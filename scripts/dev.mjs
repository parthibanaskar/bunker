import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expoDir = path.join(rootDir, "expo");

/**
 * Parse key-value pairs from a dotenv-style file into an object.
 * @param {string} filePath
 * @returns {Record<string, string>}
 */
function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const result = {};
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

const fileEnv = {
  ...loadEnvFile(path.join(rootDir, "env")),
  ...loadEnvFile(path.join(rootDir, ".env")),
};

/**
 * Return the first TCP port >= startPort that is available on 0.0.0.0.
 * @param {number} startPort
 * @returns {Promise<number>}
 */
function findFreePort(startPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(findFreePort(startPort + 1)));
    server.listen(startPort, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : startPort;
      server.close(() => resolve(port));
    });
  });
}

/** Return the first non-internal IPv4 address on the machine for LAN phone access. */
function getLanIp() {
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) return entry.address;
    }
  }
  return "localhost";
}

const isMobile = process.argv.includes("--mobile");
const apiHost = isMobile ? getLanIp() : "localhost";

const requestedApiPort = Number(process.env.PORT || "8080");
const apiPort = String(await findFreePort(requestedApiPort));
const requestedExpoPort = Math.max(Number(process.env.EXPO_PORT || "8081"), Number(apiPort) + 1);
const expoPort = String(await findFreePort(requestedExpoPort));

const sharedEnv = {
  ...fileEnv,
  ...process.env,
};

const expoEnv = {
  ...sharedEnv,
  EXPO_PUBLIC_API_URL: sharedEnv.EXPO_PUBLIC_API_URL || `http://${apiHost}:${apiPort}`,
  EXPO_PUBLIC_SUPABASE_URL:
    sharedEnv.EXPO_PUBLIC_SUPABASE_URL ||
    sharedEnv.VITE_SUPABASE_URL ||
    sharedEnv.SUPABASE_URL ||
    "",
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    sharedEnv.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    sharedEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
    sharedEnv.SUPABASE_PUBLISHABLE_KEY ||
    "",
  EXPO_PUBLIC_SPOTIFY_CLIENT_ID:
    sharedEnv.EXPO_PUBLIC_SPOTIFY_CLIENT_ID || sharedEnv.SPOTIFY_CLIENT_ID || "",
};

const children = [];
let shuttingDown = false;

/**
 * Terminate all spawned child processes.
 * @param {number} exitCode
 */
function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
  setTimeout(() => process.exit(exitCode), 300).unref();
}

/**
 * Spawn a child process with inherited stdio and unified shutdown handling.
 * @param {string} label
 * @param {string} command
 * @param {string[]} args
 * @param {string} cwd
 * @param {NodeJS.ProcessEnv} env
 */
function startProcess(label, command, args, cwd, env) {
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: "inherit",
  });
  children.push(child);

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    if (code !== 0 && code !== null) {
      console.error(`[${label}] exited with code ${code}`);
      shutdown(code);
    } else if (signal) {
      shutdown(0);
    } else {
      shutdown(0);
    }
  });

  child.on("error", (err) => {
    console.error(`[${label}] failed to start:`, err);
    shutdown(1);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const viteBin = path.join(rootDir, "node_modules", "vite", "bin", "vite.js");
const expoBin = path.join(expoDir, "node_modules", "expo", "bin", "cli");

console.log(`Starting API backend on http://${apiHost}:${apiPort} ...`);
console.log(
  isMobile
    ? `Starting Expo mobile dev server (QR) on port ${expoPort} ...`
    : `Starting Expo web app on http://localhost:${expoPort} ...`,
);

startProcess("api", process.execPath, [viteBin, "dev", "--port", apiPort], rootDir, sharedEnv);
startProcess(
  "app",
  process.execPath,
  isMobile ? [expoBin, "start", "--port", expoPort] : [expoBin, "start", "--web", "--port", expoPort],
  expoDir,
  expoEnv,
);
