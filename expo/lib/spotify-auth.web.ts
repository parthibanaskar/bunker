const STORAGE_KEY = "bunker.spotify.oauth.v1";
const VERIFIER_KEY = "bunker.spotify.pkce_verifier";

const SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-modify-playback-state",
  "user-read-playback-state",
].join(" ");

type StoredToken = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

function clientId(): string {
  return process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID || "";
}

function redirectUri(): string {
  const port = window.location.port ? `:${window.location.port}` : "";
  return `http://127.0.0.1${port}/music`;
}

export function getSpotifyRedirectUri(): string {
  return redirectUri();
}

function base64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(plain: string): Promise<string> {
  const data = new TextEncoder().encode(plain);
  const digest = await window.crypto.subtle.digest("SHA-256", data);
  return base64Url(new Uint8Array(digest));
}

function readStored(): StoredToken | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredToken>;
    if (!parsed.accessToken || !parsed.refreshToken || typeof parsed.expiresAt !== "number") return null;
    return parsed as StoredToken;
  } catch {
    return null;
  }
}

function saveStored(token: StoredToken): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(token));
}

export function isSpotifyConfigured(): boolean {
  return Boolean(clientId());
}

export function disconnectSpotify(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(VERIFIER_KEY);
}

export type SpotifyLoginResult = { ok: true } | { ok: false; error: string };

/** Redirect to Spotify OAuth PKCE authorization page. */
export async function startSpotifyLogin(): Promise<SpotifyLoginResult> {
  const id = clientId();
  if (!id) return { ok: false, error: "Spotify Client ID is missing." };
  if (window.location.hostname !== "127.0.0.1") {
    const port = window.location.port ? `:${window.location.port}` : "";
    window.location.assign(`http://127.0.0.1${port}/music?start_spotify=1`);
    return { ok: true };
  }
  const random = new Uint8Array(48);
  window.crypto.getRandomValues(random);
  const verifier = base64Url(random);
  const challenge = await sha256(verifier);
  window.sessionStorage.setItem(VERIFIER_KEY, verifier);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: id,
    scope: SCOPES,
    redirect_uri: redirectUri(),
    code_challenge_method: "S256",
    code_challenge: challenge,
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params.toString()}`);
  return { ok: true };
}

/** Exchange the ?code=... callback parameter for Spotify access + refresh tokens. */
export async function handleSpotifyCallback(): Promise<boolean> {
  const url = new URL(window.location.href);
  if (url.searchParams.get("start_spotify") === "1") {
    url.searchParams.delete("start_spotify");
    window.history.replaceState({}, "", url.toString());
    await startSpotifyLogin();
    return false;
  }
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  if (err) {
    url.searchParams.delete("error");
    window.history.replaceState({}, "", url.toString());
    return false;
  }
  if (!code) return false;

  const verifier = window.sessionStorage.getItem(VERIFIER_KEY);
  const id = clientId();
  if (!verifier || !id) return false;

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: id,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }).toString(),
  });

  window.sessionStorage.removeItem(VERIFIER_KEY);
  url.searchParams.delete("code");
  window.history.replaceState({}, "", url.toString());

  if (!res.ok) return false;
  const data = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!data.access_token || !data.refresh_token) return false;

  saveStored({
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000,
  });
  return true;
}

/** Return a valid Spotify access token, refreshing it automatically if needed. */
export async function getSpotifyToken(): Promise<string | null> {
  const stored = readStored();
  if (!stored) return null;
  if (Date.now() < stored.expiresAt) return stored.accessToken;

  const id = clientId();
  if (!id) return null;
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: id,
      grant_type: "refresh_token",
      refresh_token: stored.refreshToken,
    }).toString(),
  });
  if (!res.ok) {
    disconnectSpotify();
    return null;
  }
  const data = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!data.access_token) return null;
  const next: StoredToken = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? stored.refreshToken,
    expiresAt: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000,
  };
  saveStored(next);
  return next.accessToken;
}
