/** Native fallback stub for Spotify Web Playback OAuth. */
export function isSpotifyConfigured(): boolean {
  return false;
}

export function getSpotifyToken(): Promise<string | null> {
  return Promise.resolve(null);
}

export function startSpotifyLogin(): Promise<void> {
  return Promise.resolve();
}

export function handleSpotifyCallback(): Promise<boolean> {
  return Promise.resolve(false);
}

export function disconnectSpotify(): void {}

export function getSpotifyRedirectUri(): string {
  return "";
}
