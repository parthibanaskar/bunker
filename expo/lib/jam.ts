export type JamSource =
  | { provider: "youtube"; id: string }
  | { provider: "spotify"; kind: "track" | "album" | "playlist"; id: string };

export type JamTrack = JamSource & {
  uid: string;
  title: string;
  artist: string;
  duration?: string;
  thumbnail?: string;
};

export type JamPlaylist = {
  id: string;
  name: string;
  tracks: JamTrack[];
};

export type JamState = JamSource & {
  title: string;
  artist: string;
  thumbnail?: string;
  isPlaying: boolean;
  positionMs: number;
  updatedAtMs: number;
  byPartner: boolean;
  loop?: boolean;
};

/** Parse a YouTube or Spotify link/URI into a normalized JamSource, or null if unrecognized. */
export function parseJamUrl(raw: string): JamSource | null {
  const input = raw.trim();
  if (!input) return null;

  const spotifyUri = /^spotify:(track|album|playlist):([A-Za-z0-9]+)$/.exec(input);
  if (spotifyUri) {
    return {
      provider: "spotify",
      kind: spotifyUri[1] as "track" | "album" | "playlist",
      id: spotifyUri[2]!,
    };
  }

  try {
    const url = new URL(input.startsWith("http") ? input : `https://${input}`);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      if (id) return { provider: "youtube", id };
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      const v = url.searchParams.get("v");
      if (v) return { provider: "youtube", id: v };
      const parts = url.pathname.split("/").filter(Boolean);
      if ((parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") && parts[1]) {
        return { provider: "youtube", id: parts[1] };
      }
    }

    if (host === "open.spotify.com") {
      const parts = url.pathname.split("/").filter(Boolean).filter((p) => !p.startsWith("intl-"));
      const kind = parts[0];
      const id = parts[1];
      if ((kind === "track" || kind === "album" || kind === "playlist") && id) {
        return { provider: "spotify", kind, id };
      }
    }
  } catch {
    return null;
  }

  return null;
}

/** Compute live playback seconds for a JamState given current clock + server offset. */
export function liveJamSeconds(state: JamState, nowMs: number): number {
  const elapsed = state.isPlaying ? Math.max(0, nowMs - state.updatedAtMs) : 0;
  return Math.max(0, (state.positionMs + elapsed) / 1000);
}
