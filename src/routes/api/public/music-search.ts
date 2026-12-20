import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

const SearchResult = z.object({
  provider: z.enum(["youtube", "spotify"]),
  id: z.string(),
  title: z.string(),
  artist: z.string(),
  duration: z.string(),
  thumbnail: z.string(),
});

type SongResult = z.infer<typeof SearchResult>;

function getProp(node: unknown, key: string): unknown {
  if (typeof node !== "object" || node === null) return undefined;
  return Reflect.get(node, key);
}

function getString(node: unknown, key: string): string {
  const val = getProp(node, key);
  return typeof val === "string" ? val : "";
}

function extractText(node: unknown): string {
  const simple = getString(node, "simpleText");
  if (simple) return simple;
  const runs = getProp(node, "runs");
  if (Array.isArray(runs)) {
    return runs.map((r) => getString(r, "text")).join("");
  }
  return "";
}

function extractThumbnail(vr: unknown, videoId: string): string {
  const thumbObj = getProp(vr, "thumbnail");
  const list = getProp(thumbObj, "thumbnails");
  if (Array.isArray(list) && list.length > 0) {
    const last = list[list.length - 1];
    const url = getString(last, "url");
    if (url) return url;
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function collectRenderers(node: unknown, out: SongResult[]): void {
  if (out.length >= 10 || typeof node !== "object" || node === null) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectRenderers(item, out);
      if (out.length >= 10) break;
    }
    return;
  }
  const vr = getProp(node, "videoRenderer");
  if (typeof vr === "object" && vr !== null) {
    const id = getString(vr, "videoId");
    const title = extractText(getProp(vr, "title"));
    const artist = extractText(getProp(vr, "ownerText")) || extractText(getProp(vr, "longBylineText")) || "YouTube";
    const duration = extractText(getProp(vr, "lengthText"));
    if (id && title && duration) {
      out.push({ provider: "youtube", id, title, artist, duration, thumbnail: extractThumbnail(vr, id) });
    }
    return;
  }
  for (const val of Object.values(node)) {
    collectRenderers(val, out);
    if (out.length >= 10) break;
  }
}

let spotifyToken: { value: string; expiresAt: number } | null = null;

async function getSpotifyToken(clientId: string, clientSecret: string): Promise<string | null> {
  if (spotifyToken && Date.now() < spotifyToken.expiresAt) return spotifyToken.value;
  const creds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${creds}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) return null;
  const data: unknown = await res.json();
  const token = getString(data, "access_token");
  const expiresIn = getProp(data, "expires_in");
  if (!token) return null;
  spotifyToken = {
    value: token,
    expiresAt: Date.now() + ((typeof expiresIn === "number" ? expiresIn : 3600) - 60) * 1000,
  };
  return token;
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

async function searchSpotify(query: string, clientId: string, clientSecret: string): Promise<SongResult[]> {
  const token = await getSpotifyToken(clientId, clientSecret);
  if (!token) return [];
  const res = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=10`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const data: unknown = await res.json();
  const items = getProp(getProp(data, "tracks"), "items");
  if (!Array.isArray(items)) return [];
  const out: SongResult[] = [];
  for (const item of items) {
    const id = getString(item, "id");
    const title = getString(item, "name");
    const artistsRaw = getProp(item, "artists");
    const artist = Array.isArray(artistsRaw)
      ? artistsRaw.map((a) => getString(a, "name")).filter(Boolean).join(", ")
      : "Spotify";
    const durationMs = getProp(item, "duration_ms");
    const duration = typeof durationMs === "number" ? formatMs(durationMs) : "";
    const images = getProp(getProp(item, "album"), "images");
    const thumbnail = Array.isArray(images) && images.length > 0 ? getString(images[images.length - 1], "url") : "";
    if (id && title) {
      out.push({ provider: "spotify", id, title, artist: artist || "Spotify", duration, thumbnail });
    }
  }
  return out;
}

function readEnvFallback(key: string): string {
  const fromProc = process.env[key];
  if (fromProc) return fromProc;
  for (const name of [".env", "env"]) {
    const filePath = path.join(process.cwd(), name);
    if (!existsSync(filePath)) continue;
    for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0 || line.slice(0, eq).trim() !== key) continue;
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (val) return val;
    }
  }
  return "";
}

export const Route = createFileRoute("/api/public/music-search")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchSongs",
        input: z.object({
          q: z.string().min(1).max(120),
          source: z.enum(["spotify", "youtube"]).optional(),
        }),
        output: z.object({ results: z.array(SearchResult) }),
        handler: async ({ input }) => {
          const trimmed = input.q.trim();
          if (input.source !== "youtube") {
            const clientId = readEnvFallback("SPOTIFY_CLIENT_ID");
            const clientSecret = readEnvFallback("SPOTIFY_CLIENT_SECRET");
            if (clientId && clientSecret) {
              const spotifyResults = await searchSpotify(trimmed, clientId, clientSecret);
              if (input.source === "spotify" || spotifyResults.length > 0) {
                return { results: spotifyResults };
              }
            } else if (input.source === "spotify") {
              throw apiError(400, "SPOTIFY_NOT_CONFIGURED");
            }
          }

          const query = encodeURIComponent(trimmed);
          const res = await fetch(`https://www.youtube.com/results?search_query=${query}`, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              "Accept-Language": "en-US,en;q=0.9",
            },
          });
          if (res.ok) {
            const html = await res.text();
            const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
            if (match?.[1]) {
              const parsed: unknown = JSON.parse(match[1]);
              const results: SongResult[] = [];
              collectRenderers(parsed, results);
              if (results.length > 0) return { results };
            }
          }

          // Fallback to YouTube Innertube search API when HTML scraping is blocked in serverless regions.
          const ytApiRes = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            },
            body: JSON.stringify({
              context: {
                client: {
                  clientName: "WEB",
                  clientVersion: "2.20240529.01.00",
                  hl: "en",
                  gl: "US",
                },
              },
              query: trimmed,
            }),
          });
          if (!ytApiRes.ok) return { results: [] };
          const apiParsed: unknown = await ytApiRes.json();
          const apiResults: SongResult[] = [];
          collectRenderers(apiParsed, apiResults);
          return { results: apiResults };
        },
      }),
    ),
  },
});
