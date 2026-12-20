import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

const STORAGE_KEY = "bunker.spotify.oauth.v1";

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

export function getSpotifyRedirectUri(): string {
  return Linking.createURL("music");
}

function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    out += chars[b0 >> 2] ?? "";
    out += chars[((b0 & 3) << 4) | (b1 >> 4)] ?? "";
    if (i + 1 < bytes.length) out += chars[((b1 & 15) << 2) | (b2 >> 6)] ?? "";
    if (i + 2 < bytes.length) out += chars[b2 & 63] ?? "";
  }
  return out;
}

function parseStoredToken(raw: string | null): StoredToken | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const rec = Object.fromEntries(Object.entries(parsed));
    if (
      typeof rec["accessToken"] === "string" &&
      typeof rec["refreshToken"] === "string" &&
      typeof rec["expiresAt"] === "number"
    ) {
      return {
        accessToken: rec["accessToken"],
        refreshToken: rec["refreshToken"],
        expiresAt: rec["expiresAt"],
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function readStored(): Promise<StoredToken | null> {
  try {
    return parseStoredToken(await AsyncStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

async function saveStored(token: StoredToken): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(token));
}

export function isSpotifyConfigured(): boolean {
  return Boolean(clientId());
}

export function disconnectSpotify(): void {
  void AsyncStorage.removeItem(STORAGE_KEY);
}

export type SpotifyLoginResult = { ok: true } | { ok: false; error: string };

/** Open Spotify OAuth PKCE in an in-app browser session and exchange the code for tokens. */
export async function startSpotifyLogin(): Promise<SpotifyLoginResult> {
  const id = clientId();
  if (!id) return { ok: false, error: "Spotify Client ID is missing." };

  try {
    const verifier = bytesToBase64Url(Crypto.getRandomBytes(48));
    const challenge = toBase64Url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      }),
    );
    const redirectUri = getSpotifyRedirectUri();

    const params = new URLSearchParams({
      response_type: "code",
      client_id: id,
      scope: SCOPES,
      redirect_uri: redirectUri,
      code_challenge_method: "S256",
      code_challenge: challenge,
    });

    const result = await WebBrowser.openAuthSessionAsync(
      `https://accounts.spotify.com/authorize?${params.toString()}`,
      redirectUri,
    );
    if (result.type !== "success" || !result.url) {
      return {
        ok: false,
        error: `Spotify sign-in cancelled or failed (${result.type}). Make sure ${redirectUri} is in Spotify Redirect URIs.`,
      };
    }

    const returned = new URL(result.url);
    const authErr = returned.searchParams.get("error");
    if (authErr) {
      return { ok: false, error: `Spotify denied access: ${authErr}` };
    }
    const code = returned.searchParams.get("code");
    if (!code) {
      return { ok: false, error: "Spotify did not return an authorization code." };
    }

    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: id,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }).toString(),
    });
    const rawJson: unknown = await res.json().catch(() => null);
    const data =
      typeof rawJson === "object" && rawJson !== null ? Object.fromEntries(Object.entries(rawJson)) : {};
    if (!res.ok) {
      const desc =
        typeof data["error_description"] === "string"
          ? data["error_description"]
          : typeof data["error"] === "string"
            ? data["error"]
            : `HTTP ${res.status}`;
      return { ok: false, error: `Spotify token error: ${desc}` };
    }

    if (typeof data["access_token"] !== "string" || typeof data["refresh_token"] !== "string") {
      return { ok: false, error: "Spotify returned an invalid token payload." };
    }
    const expiresIn = typeof data["expires_in"] === "number" ? data["expires_in"] : 3600;

    await saveStored({
      accessToken: data["access_token"],
      refreshToken: data["refresh_token"],
      expiresAt: Date.now() + (expiresIn - 60) * 1000,
    });
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "Spotify sign-in failed." };
  }
}

export function handleSpotifyCallback(): Promise<boolean> {
  return Promise.resolve(false);
}

/** Return a valid Spotify access token, refreshing it automatically if needed. */
export async function getSpotifyToken(): Promise<string | null> {
  const stored = await readStored();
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

  const rawJson: unknown = await res.json();
  if (typeof rawJson !== "object" || rawJson === null) return null;
  const data = Object.fromEntries(Object.entries(rawJson));
  if (typeof data["access_token"] !== "string") return null;
  const expiresIn = typeof data["expires_in"] === "number" ? data["expires_in"] : 3600;

  const next: StoredToken = {
    accessToken: data["access_token"],
    refreshToken: typeof data["refresh_token"] === "string" ? data["refresh_token"] : stored.refreshToken,
    expiresAt: Date.now() + (expiresIn - 60) * 1000,
  };
  await saveStored(next);
  return next.accessToken;
}
