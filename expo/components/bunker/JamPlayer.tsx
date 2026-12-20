import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { JamEmbed } from "@/components/bunker/JamEmbed";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { useJamSession } from "@/lib/jam-session";
import { ApiError } from "@/lib/api-client";
import { searchSongs, type SearchSongsOutput } from "@/lib/api.gen";
import { useBunker } from "@/lib/bunker";
import { tick } from "@/lib/haptics";
import {
  type JamPlaylist,
  type JamSource,
  type JamState,
  type JamTrack,
  liveJamSeconds,
  parseJamUrl,
} from "@/lib/jam";
import { stopPianoMusic } from "@/lib/piano-music";
import {
  disconnectSpotify,
  getSpotifyRedirectUri,
  getSpotifyToken,
  handleSpotifyCallback,
  isSpotifyConfigured,
  startSpotifyLogin,
} from "@/lib/spotify-auth";

async function searchSpotifyWithUserToken(q: string, token: string): Promise<SearchSongResult[]> {
  const res = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=10`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const raw: unknown = await res.json().catch(() => null);
  if (typeof raw !== "object" || raw === null) return [];
  const tracksObj = Reflect.get(raw, "tracks");
  const items = typeof tracksObj === "object" && tracksObj !== null ? Reflect.get(tracksObj, "items") : null;
  if (!Array.isArray(items)) return [];

  const out: SearchSongResult[] = [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) continue;
    const id = Reflect.get(item, "id");
    const title = Reflect.get(item, "name");
    if (typeof id !== "string" || typeof title !== "string" || !id || !title) continue;
    const artistsRaw = Reflect.get(item, "artists");
    const artist = Array.isArray(artistsRaw)
      ? artistsRaw
          .map((a) => (typeof a === "object" && a !== null ? Reflect.get(a, "name") : null))
          .filter((n): n is string => typeof n === "string" && n.length > 0)
          .join(", ")
      : "Spotify";
    const durationMs = Reflect.get(item, "duration_ms");
    const totalSec = typeof durationMs === "number" ? Math.max(0, Math.floor(durationMs / 1000)) : 0;
    const duration =
      totalSec > 0 ? `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}` : "";
    const album = Reflect.get(item, "album");
    const images = typeof album === "object" && album !== null ? Reflect.get(album, "images") : null;
    const lastImg = Array.isArray(images) && images.length > 0 ? images[images.length - 1] : null;
    const thumb =
      typeof lastImg === "object" && lastImg !== null && typeof Reflect.get(lastImg, "url") === "string"
        ? String(Reflect.get(lastImg, "url"))
        : "";
    out.push({
      provider: "spotify",
      id,
      title,
      artist: artist || "Spotify",
      duration,
      thumbnail: thumb,
    });
  }
  return out;
}

function ytText(node: unknown): string {
  if (typeof node !== "object" || node === null) return "";
  const simple = Reflect.get(node, "simpleText");
  if (typeof simple === "string") return simple;
  const runs = Reflect.get(node, "runs");
  if (Array.isArray(runs)) {
    return runs
      .map((r) => (typeof r === "object" && r !== null ? Reflect.get(r, "text") : ""))
      .filter((t): t is string => typeof t === "string")
      .join("");
  }
  return "";
}

function collectYoutubeVideos(node: unknown, out: SearchSongResult[]): void {
  if (out.length >= 10 || typeof node !== "object" || node === null) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectYoutubeVideos(item, out);
      if (out.length >= 10) break;
    }
    return;
  }
  const vr = Reflect.get(node, "videoRenderer");
  if (typeof vr === "object" && vr !== null) {
    const id = Reflect.get(vr, "videoId");
    const title = ytText(Reflect.get(vr, "title"));
    const artist =
      ytText(Reflect.get(vr, "ownerText")) || ytText(Reflect.get(vr, "longBylineText")) || "YouTube";
    const duration = ytText(Reflect.get(vr, "lengthText"));
    if (typeof id === "string" && id && title && duration) {
      out.push({
        provider: "youtube",
        id,
        title,
        artist,
        duration,
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
    }
    return;
  }
  for (const val of Object.values(node)) {
    collectYoutubeVideos(val, out);
    if (out.length >= 10) break;
  }
}

async function searchYoutubeDirect(q: string): Promise<SearchSongResult[]> {
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB",
            clientVersion: "2.20240529.01.00",
            hl: "en",
            gl: "US",
          },
        },
        query: q,
      }),
    });
    if (!res.ok) return [];
    const data: unknown = await res.json().catch(() => null);
    const out: SearchSongResult[] = [];
    collectYoutubeVideos(data, out);
    return out;
  } catch {
    return [];
  }
}

async function performSongSearch(q: string, source: "spotify" | "youtube"): Promise<SearchSongResult[]> {
  if (source === "spotify") {
    const token = await getSpotifyToken();
    if (token) {
      const direct = await searchSpotifyWithUserToken(q, token);
      if (direct.length > 0) return direct;
    }
    const serverRes = await searchSongs({ q, source: "spotify" });
    return serverRes.results;
  }

  try {
    const ytRes = await searchSongs({ q, source: "youtube" });
    if (ytRes.results.length > 0) return ytRes.results;
  } catch {
    // Fall back to direct client YouTube search when Vercel IP is blocked.
  }
  return searchYoutubeDirect(q);
}

type SearchSongResult = SearchSongsOutput["results"][number];

const PLAYLISTS_KEY = "bunker.jam.playlists.v1";
const HISTORY_KEY = "bunker.jam.history.v1";

function makeUid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Real-time synced Spotify + YouTube Music Player with Queue, History, Recommendations, and Playlists. */
export function JamPlayer() {
  const { session, home, clockOffsetMs } = useBunker();
  const userId = session?.user.id ?? null;
  const bunkerId = home?.bunker?.id ?? null;
  const partner = home?.bunker?.partner;
  const win = useWindowDimensions();
  const wide = win.width >= 780;

  const [spotifyQuery, setSpotifyQuery] = useState("");
  const [ytQuery, setYtQuery] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [inputMode, setInputMode] = useState<"spotify" | "youtube" | "link">("spotify");
  const [searchingSource, setSearchingSource] = useState<"spotify" | "youtube" | null>(null);
  const [resultsSource, setResultsSource] = useState<"spotify" | "youtube" | null>(null);
  const [results, setResults] = useState<SearchSongResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const {
    jam,
    setJam,
    queue,
    setQueue,
    inSession,
    partnerInSession,
    setPartnerInSession,
    spotifyConnected,
    setSpotifyConnected,
    startSession,
    endSession,
    registerHandlers,
  } = useJamSession();
  const [history, setHistory] = useState<JamTrack[]>([]);
  const [recommendations, setRecommendations] = useState<SearchSongResult[]>([]);
  const [playlists, setPlaylists] = useState<JamPlaylist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [playlistName, setPlaylistName] = useState("");

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const stateRef = useRef<{ jam: JamState | null; queue: JamTrack[]; playlists: JamPlaylist[] }>({
    jam: null,
    queue: [],
    playlists: [],
  });
  stateRef.current = { jam, queue, playlists };
  const offsetRef = useRef(clockOffsetMs);
  offsetRef.current = clockOffsetMs;
  const searchSeqRef = useRef(0);
  const triedEmbedIdsRef = useRef<Set<string>>(new Set());
  const [showAllHistory, setShowAllHistory] = useState(false);

  // Load saved playlists, history, and Spotify OAuth session/callback on mount.
  useEffect(() => {
    AsyncStorage.getItem(PLAYLISTS_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) setPlaylists(parsed as JamPlaylist[]);
      })
      .catch(() => {});

    AsyncStorage.getItem(HISTORY_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) setHistory(parsed as JamTrack[]);
      })
      .catch(() => {});

    void handleSpotifyCallback().then(() =>
      getSpotifyToken().then((t) => setSpotifyConnected(Boolean(t))),
    );
  }, []);

  const persistPlaylists = (next: JamPlaylist[]) => {
    setPlaylists(next);
    AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const pushHistory = (track: JamTrack) => {
    setHistory((prev) => {
      const filtered = prev.filter((item) => !(item.provider === track.provider && item.id === track.id));
      const next = [track, ...filtered].slice(0, 25);
      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  // Live dropdown for Spotify search as the user types each letter.
  useEffect(() => {
    const q = spotifyQuery.trim();
    if (q.length < 2) {
      if (q.length === 0 && resultsSource === "spotify") {
        setResults([]);
        setResultsSource(null);
        setError(null);
      }
      return;
    }

    const seq = ++searchSeqRef.current;
    setSearchingSource("spotify");
    setError(null);
    const timer = setTimeout(() => {
      performSongSearch(q, "spotify")
        .then((items) => {
          if (seq !== searchSeqRef.current) return;
          setError(null);
          setResultsSource("spotify");
          setResults(items);
          setSearchingSource(null);
        })
        .catch((err: unknown) => {
          if (seq !== searchSeqRef.current) return;
          setSearchingSource(null);
          const msg = err instanceof ApiError ? String((err.body as { error?: string } | null)?.error ?? err.message) : "Spotify search failed.";
          setError(`Spotify search error: ${msg}`);
        });
    }, 380);

    return () => clearTimeout(timer);
  }, [resultsSource, spotifyQuery]);

  // Live dropdown for YouTube search as the user types each letter.
  useEffect(() => {
    const q = ytQuery.trim();
    if (q.length < 2) {
      if (q.length === 0 && resultsSource === "youtube") {
        setResults([]);
        setResultsSource(null);
        setError(null);
      }
      return;
    }

    const seq = ++searchSeqRef.current;
    setSearchingSource("youtube");
    setError(null);
    const timer = setTimeout(() => {
      performSongSearch(q, "youtube")
        .then((items) => {
          if (seq !== searchSeqRef.current) return;
          setError(null);
          setResultsSource("youtube");
          setResults(items);
          setSearchingSource(null);
        })
        .catch((err: unknown) => {
          if (seq !== searchSeqRef.current) return;
          setSearchingSource(null);
          const msg = err instanceof ApiError ? String((err.body as { error?: string } | null)?.error ?? err.message) : "YouTube search failed.";
          setError(`YouTube search error: ${msg}`);
        });
    }, 380);

    return () => clearTimeout(timer);
  }, [resultsSource, ytQuery]);

  // Fetch diverse recommendations based on the primary artist & recent listening taste (filtering out remixes/duplicates of the current song).
  useEffect(() => {
    const seed = jam ?? history[0] ?? null;
    if (!seed) return;
    const primaryArtist = seed.artist.split(",")[0]?.trim() || "";
    const query =
      primaryArtist && primaryArtist !== "YouTube" && primaryArtist !== "Spotify"
        ? spotifyConnected
          ? `artist:${primaryArtist}`
          : primaryArtist
        : seed.title;
    const source = spotifyConnected ? "spotify" : "youtube";

    const normTitle = (t: string) =>
      t
        .toLowerCase()
        .replace(/\(.*?\)|\[.*?\]/g, "")
        .replace(/\s*-\s*(dance mix|jhankar|mega mix|remix|lofi|slowed|reverb|unplugged|live|from\s+.*).*$/i, "")
        .replace(/[^a-z0-9\s]/g, "")
        .trim();

    const seedNorm = normTitle(seed.title);
    let cancelled = false;
    searchSongs({ q: query, source })
      .then((data) => {
        if (cancelled) return;
        const seen = new Set<string>([seedNorm]);
        const unique: SearchSongResult[] = [];
        for (const r of data.results) {
          if (r.id === seed.id) continue;
          const n = normTitle(r.title);
          if (!n || seen.has(n) || (seedNorm && n.includes(seedNorm))) continue;
          seen.add(n);
          unique.push(r);
          if (unique.length >= 6) break;
        }
        setRecommendations(unique);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [jam?.id, jam?.artist, spotifyConnected, history.length]);

  useEffect(() => {
    if (!bunkerId || !userId) {
      channelRef.current = null;
      return;
    }
    const channel = supabase.channel(`bunker-jam:${bunkerId}`);
    channel
      .on("broadcast", { event: "jam_sync" }, (msg) => {
        const p = typeof msg.payload === "object" && msg.payload !== null ? (msg.payload as Record<string, unknown>) : null;
        if (!p || p.fromId === userId) return;
        if (p.jam !== undefined) {
          const incomingJam = p.jam as JamState | null;
          if (incomingJam) stopPianoMusic();
          setJam(incomingJam ? { ...incomingJam, byPartner: true } : null);
        }
        if (Array.isArray(p.queue)) setQueue(p.queue as JamTrack[]);
        if (Array.isArray(p.playlists)) persistPlaylists(p.playlists as JamPlaylist[]);
      })
      .on("broadcast", { event: "session_state" }, (msg) => {
        const p = typeof msg.payload === "object" && msg.payload !== null ? (msg.payload as Record<string, unknown>) : null;
        if (!p || p.fromId === userId) return;
        setPartnerInSession(Boolean(p.active));
      })
      .on("broadcast", { event: "jam_request" }, (msg) => {
        const p = typeof msg.payload === "object" && msg.payload !== null ? (msg.payload as Record<string, unknown>) : null;
        if (!p || p.fromId === userId) return;
        const cur = stateRef.current;
        if (!cur.jam && cur.queue.length === 0) return;
        const syncedJam = cur.jam
          ? {
              ...cur.jam,
              positionMs: Math.round(liveJamSeconds(cur.jam, Date.now() + offsetRef.current) * 1000),
              updatedAtMs: Date.now() + offsetRef.current,
            }
          : null;
        void channel.send({
          type: "broadcast",
          event: "jam_sync",
          payload: { jam: syncedJam, queue: cur.queue, playlists: cur.playlists, fromId: userId },
        });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.send({ type: "broadcast", event: "jam_request", payload: { fromId: userId } });
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [bunkerId, userId]);

  const syncAll = (next: { jam?: JamState | null; queue?: JamTrack[]; playlists?: JamPlaylist[] }) => {
    const nextJam = next.jam !== undefined ? next.jam : jam;
    const nextQueue = next.queue !== undefined ? next.queue : queue;
    const nextPlaylists = next.playlists !== undefined ? next.playlists : playlists;
    if (next.jam !== undefined) setJam(nextJam);
    if (next.queue !== undefined) setQueue(nextQueue);
    if (next.playlists !== undefined) persistPlaylists(nextPlaylists);

    if (channelRef.current && userId) {
      void channelRef.current.send({
        type: "broadcast",
        event: "jam_sync",
        payload: { jam: nextJam, queue: nextQueue, playlists: nextPlaylists, fromId: userId },
      });
    }
  };

  const toTrack = (item: SearchSongResult): JamTrack =>
    item.provider === "spotify"
      ? {
          provider: "spotify",
          kind: "track",
          id: item.id,
          uid: makeUid(),
          title: item.title,
          artist: item.artist,
          duration: item.duration,
          thumbnail: item.thumbnail,
        }
      : {
          provider: "youtube",
          id: item.id,
          uid: makeUid(),
          title: item.title,
          artist: item.artist,
          duration: item.duration,
          thumbnail: item.thumbnail,
        };

  const playTrack = (track: JamTrack, nextQueue?: JamTrack[], recordHistory = true) => {
    tick();
    stopPianoMusic();
    setResults([]);
    setError(null);
    if (track.provider === "youtube") triedEmbedIdsRef.current.add(track.id);
    if (recordHistory) pushHistory(track);

    const nextJam: JamState =
      track.provider === "youtube"
        ? {
            provider: "youtube",
            id: track.id,
            title: track.title,
            artist: track.artist,
            thumbnail: track.thumbnail,
            isPlaying: true,
            positionMs: 0,
            updatedAtMs: Date.now() + offsetRef.current,
            byPartner: false,
            loop: jam?.loop,
          }
        : {
            provider: "spotify",
            kind: track.kind,
            id: track.id,
            title: track.title,
            artist: track.artist,
            thumbnail: track.thumbnail,
            isPlaying: true,
            positionMs: 0,
            updatedAtMs: Date.now() + offsetRef.current,
            byPartner: false,
            loop: jam?.loop,
          };
    syncAll({ jam: nextJam, ...(nextQueue ? { queue: nextQueue } : {}) });
  };

  /** Automatically swap a YouTube upload if blocked, or play full YouTube audio when Spotify embed falls back. */
  const handleEmbedError = async () => {
    if (!jam) return;
    if (jam.provider === "spotify") {
      try {
        const yt = await searchSongs({ q: `${jam.title} ${jam.artist} audio`, source: "youtube" });
        const best = yt.results[0];
        if (best) {
          playTrack(toTrack(best), undefined, false);
          return;
        }
      } catch {
        // Ignore fallback errors.
      }
      setError("Could not load full audio on YouTube — try Open in Spotify.");
      return;
    }
    triedEmbedIdsRef.current.add(jam.id);
    if (triedEmbedIdsRef.current.size <= 2) {
      try {
        const alt = await searchSongs({ q: `${jam.title} audio`, source: "youtube" });
        const candidate = alt.results.find((r) => !triedEmbedIdsRef.current.has(r.id));
        if (candidate) {
          playTrack(
            {
              provider: "youtube",
              id: candidate.id,
              uid: makeUid(),
              title: jam.title,
              artist: jam.artist,
              duration: candidate.duration,
              thumbnail: jam.thumbnail || candidate.thumbnail,
            },
            undefined,
            false,
          );
          return;
        }
      } catch {
        // Ignore fallback lookup errors.
      }
    }
    if (spotifyConnected) {
      try {
        const sp = await searchSongs({ q: jam.title, source: "spotify" });
        const best = sp.results[0];
        if (best) {
          playTrack(toTrack(best), undefined, false);
          return;
        }
      } catch {
        // Ignore Spotify fallback errors.
      }
    }
    setError("YouTube blocked embedding for this song — try another upload or play it on Spotify.");
  };

  const playSearchItem = (item: SearchSongResult) => {
    triedEmbedIdsRef.current.clear();
    setSpotifyQuery("");
    setYtQuery("");
    playTrack(toTrack(item));
  };

  const runSearch = async (source: "spotify" | "youtube") => {
    const q = (source === "spotify" ? spotifyQuery : ytQuery).trim();
    if (!q) return;
    setError(null);

    const seq = ++searchSeqRef.current;
    setSearchingSource(source);
    try {
      const items = await performSongSearch(q, source);
      if (seq !== searchSeqRef.current) return;
      setError(null);
      setResultsSource(source);
      setResults(items);
      if (source === "spotify") setSpotifyQuery("");
      else setYtQuery("");
      if (items.length === 0) setError("No songs found. Try another search.");
    } catch (err: unknown) {
      if (seq !== searchSeqRef.current) return;
      const msg = err instanceof ApiError ? String((err.body as { error?: string } | null)?.error ?? err.message) : "Search failed.";
      setError(source === "spotify" ? `Spotify search error: ${msg}` : `YouTube search error: ${msg}`);
    } finally {
      if (seq === searchSeqRef.current) setSearchingSource(null);
    }
  };

  const handleLinkPlay = () => {
    triedEmbedIdsRef.current.clear();
    const parsed: JamSource | null = parseJamUrl(linkInput);
    if (!parsed) {
      setError("Paste a valid YouTube or Spotify link.");
      return;
    }
    setError(null);
    setLinkInput("");
    playTrack({
      ...parsed,
      uid: makeUid(),
      title: parsed.provider === "youtube" ? "YouTube Track" : "Spotify Track",
      artist: parsed.provider === "youtube" ? "YouTube" : "Spotify",
    });
  };

  const addToQueue = (item: SearchSongResult) => {
    tick();
    setSpotifyQuery("");
    setYtQuery("");
    setResults([]);
    if (!jam) {
      playSearchItem(item);
      return;
    }
    syncAll({ queue: [...queue, toTrack(item)] });
  };

  const removeFromQueue = (uid: string) => {
    tick();
    syncAll({ queue: queue.filter((t) => t.uid !== uid) });
  };

  const playNextInQueue = () => {
    if (queue.length === 0) return;
    const [first, ...rest] = queue;
    if (first) playTrack(first, rest);
  };

  const playPrevOrRestart = () => {
    if (!jam) return;
    tick();
    const posMs = liveJamSeconds(jam, Date.now() + offsetRef.current) * 1000;
    if (posMs > 4000 || history.length < 2) {
      syncAll({
        jam: {
          ...jam,
          isPlaying: true,
          positionMs: 0,
          updatedAtMs: Date.now() + offsetRef.current,
          byPartner: false,
        },
      });
      return;
    }
    const prev = history[1];
    if (prev) playTrack(prev, queue, false);
  };

  const seekBy = (deltaMs: number) => {
    if (!jam) return;
    if (jam.provider === "spotify" && !spotifyConnected) return;
    tick();
    const curMs = liveJamSeconds(jam, Date.now() + offsetRef.current) * 1000;
    const nextMs = Math.max(0, Math.round(curMs + deltaMs));
    syncAll({
      jam: {
        ...jam,
        positionMs: nextMs,
        updatedAtMs: Date.now() + offsetRef.current,
        byPartner: false,
      },
    });
  };

  const toggleLoop = () => {
    if (!jam) return;
    tick();
    const posMs = Math.round(liveJamSeconds(jam, Date.now() + offsetRef.current) * 1000);
    syncAll({
      jam: {
        ...jam,
        positionMs: posMs,
        updatedAtMs: Date.now() + offsetRef.current,
        loop: !jam.loop,
        byPartner: false,
      },
    });
  };

  const handleTrackEnded = () => {
    if (jam?.loop) {
      syncAll({
        jam: {
          ...jam,
          isPlaying: true,
          positionMs: 0,
          updatedAtMs: Date.now() + offsetRef.current,
          byPartner: false,
        },
      });
      return;
    }
    playNextInQueue();
  };

  const togglePlay = () => {
    if (!jam) return;
    if (jam.provider === "spotify" && !spotifyConnected) return;
    tick();
    const posMs = Math.round(liveJamSeconds(jam, Date.now() + offsetRef.current) * 1000);
    syncAll({
      jam: {
        ...jam,
        isPlaying: !jam.isPlaying,
        positionMs: posMs,
        updatedAtMs: Date.now() + offsetRef.current,
        byPartner: false,
      },
    });
  };

  const handlePlaybackChange = (isPlaying: boolean, positionMs: number) => {
    if (!jam) return;
    syncAll({
      jam: {
        ...jam,
        isPlaying,
        positionMs,
        updatedAtMs: Date.now() + offsetRef.current,
        byPartner: false,
      },
    });
  };

  useEffect(() => {
    registerHandlers({
      onTogglePlay: togglePlay,
      onEnded: handleTrackEnded,
      onNext: playNextInQueue,
      onPlaybackChange: handlePlaybackChange,
      onEmbedError: () => {
        void handleEmbedError();
      },
    });
  });

  const createOrSavePlaylist = () => {
    const name = playlistName.trim();
    if (!name) return;
    const tracksToSave: JamTrack[] = [];
    if (jam) {
      tracksToSave.push(
        jam.provider === "youtube"
          ? { provider: "youtube", id: jam.id, uid: makeUid(), title: jam.title, artist: jam.artist, thumbnail: jam.thumbnail }
          : { provider: "spotify", kind: jam.kind, id: jam.id, uid: makeUid(), title: jam.title, artist: jam.artist, thumbnail: jam.thumbnail },
      );
    }
    tracksToSave.push(...queue.map((t) => ({ ...t, uid: makeUid() })));
    const newPl: JamPlaylist = { id: makeUid(), name, tracks: tracksToSave };
    tick();
    setPlaylistName("");
    setActivePlaylistId(newPl.id);
    syncAll({ playlists: [newPl, ...playlists] });
  };

  const addItemToPlaylist = (item: SearchSongResult) => {
    if (playlists.length === 0) return;
    const targetId = activePlaylistId && playlists.some((p) => p.id === activePlaylistId) ? activePlaylistId : playlists[0]!.id;
    const track = toTrack(item);
    tick();
    syncAll({
      playlists: playlists.map((p) =>
        p.id === targetId
          ? { ...p, tracks: [...p.tracks, track] }
          : p,
      ),
    });
  };

  const loadPlaylist = (pl: JamPlaylist) => {
    if (pl.tracks.length === 0) return;
    const [first, ...rest] = pl.tracks.map((t) => ({ ...t, uid: makeUid() }));
    if (first) playTrack(first, rest);
  };

  const deletePlaylist = (id: string) => {
    tick();
    syncAll({ playlists: playlists.filter((p) => p.id !== id) });
  };

  const sectionCardStyle = {
    backgroundColor: "rgba(10, 12, 30, 0.58)",
  } as const;

  const rowDividerStyle = {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.07)",
  } as const;

  const renderResultsDropdown = (source: "spotify" | "youtube") => {
    if (results.length === 0 || resultsSource !== source) return null;
    return (
      <View
        className="mt-2 overflow-hidden rounded-[14px] p-2"
        style={{
          backgroundColor: "rgba(12, 14, 34, 0.96)",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.45,
          shadowRadius: 18,
          elevation: 12,
        }}
      >
        <View className="mb-1 flex-row items-center justify-between px-2 py-1">
          <Text className="text-[12px] font-medium text-foreground/70">
            {source === "spotify" ? "Spotify" : "YouTube"}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setResults([]);
              setSpotifyQuery("");
              setYtQuery("");
            }}
          >
            <Text className="text-[12px] text-foreground/70">Close</Text>
          </Pressable>
        </View>
        <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled>
          {results.map((item, idx) => (
            <View
              key={item.id}
              className="flex-row items-center gap-3 px-2 py-2"
              style={idx < results.length - 1 ? rowDividerStyle : undefined}
            >
              <Image source={{ uri: item.thumbnail }} style={{ width: 42, height: 42, borderRadius: 6 }} contentFit="cover" />
              <Pressable accessibilityRole="button" onPress={() => void playSearchItem(item)} className="flex-1 active:opacity-75">
                <Text className="text-[14px] font-medium text-foreground" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text className="text-[12px] text-foreground/60" numberOfLines={1}>
                  {item.artist} • {item.duration}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void addToQueue(item)}
                className="px-2 py-1 active:opacity-70"
              >
                <Text className="text-[13px] font-medium text-foreground/80">+ Queue</Text>
              </Pressable>
              {playlists.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => addItemToPlaylist(item)}
                  className="px-2 py-1 active:opacity-70"
                >
                  <Text className="text-[13px] font-medium text-accent">+ PL</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const queueSection = (
    <View className="gap-1 rounded-[16px] px-4 py-3" style={sectionCardStyle}>
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="text-[15px] font-semibold text-foreground">Up Next ({queue.length})</Text>
        {queue.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => syncAll({ queue: [] })}>
            <Text className="text-[12px] text-foreground/65">Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {queue.length === 0 ? (
        <Text className="py-1 text-[13px] text-foreground/65">Queue is empty.</Text>
      ) : (
        queue.map((t, index) => (
          <View
            key={t.uid}
            className="flex-row items-center gap-3 py-2.5"
            style={index < queue.length - 1 ? rowDividerStyle : undefined}
          >
            <Text className="w-5 text-center text-[12px] text-foreground/50">{index + 1}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => playTrack(t, queue.filter((qItem) => qItem.uid !== t.uid))}
              className="flex-1 active:opacity-75"
            >
              <Text className="text-[14px] font-medium text-foreground" numberOfLines={1}>
                {t.title}
              </Text>
              <Text className="text-[12px] text-foreground/60" numberOfLines={1}>
                {t.artist}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${t.title}`}
              onPress={() => removeFromQueue(t.uid)}
              className="px-2 py-1 active:opacity-70"
            >
              <Text className="text-[14px] text-foreground/55">✕</Text>
            </Pressable>
          </View>
        ))
      )}
    </View>
  );

  const historySection = (
    <View className="gap-1 rounded-[16px] px-4 py-3" style={sectionCardStyle}>
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="text-[15px] font-semibold text-foreground">History ({history.length})</Text>
        {history.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setHistory([]);
              AsyncStorage.removeItem(HISTORY_KEY).catch(() => {});
            }}
          >
            <Text className="text-[12px] text-foreground/65">Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {history.length === 0 ? (
        <Text className="py-1 text-[13px] text-foreground/65">Songs you play will appear here.</Text>
      ) : (
        <>
          {(showAllHistory ? history.slice(0, 15) : history.slice(0, 3)).map((t, idx, arr) => (
            <Pressable
              key={`${t.provider}-${t.id}-${t.uid}`}
              accessibilityRole="button"
              onPress={() => playTrack(t)}
              className="flex-row items-center gap-3 py-2.5 active:opacity-75"
              style={idx < arr.length - 1 ? rowDividerStyle : undefined}
            >
              {t.thumbnail ? (
                <Image source={{ uri: t.thumbnail }} style={{ width: 40, height: 40, borderRadius: 6 }} contentFit="cover" />
              ) : null}
              <View className="flex-1">
                <Text className="text-[14px] font-medium text-foreground" numberOfLines={1}>
                  {t.title}
                </Text>
                <Text className="text-[12px] text-foreground/60" numberOfLines={1}>
                  {t.artist}
                </Text>
              </View>
              <Text className="text-[12px] font-medium text-foreground/75">Play</Text>
            </Pressable>
          ))}
          {history.length > 3 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                setShowAllHistory((v) => !v);
              }}
              className="mt-1 items-center py-2 active:opacity-75"
            >
              <Text className="text-[12px] font-medium text-accent">
                {showAllHistory ? "Show less" : `More (${history.length - 3})`}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );

  const recommendedSection = (
    <View className="gap-1 rounded-[16px] px-4 py-3" style={sectionCardStyle}>
      <Text className="mb-1 text-[15px] font-semibold text-foreground">Recommended</Text>
      {recommendations.length === 0 ? (
        <Text className="py-1 text-[13px] text-foreground/65">
          Play a song to get recommendations.
        </Text>
      ) : (
        recommendations.map((item, idx) => (
          <View
            key={`rec-${item.id}`}
            className="flex-row items-center gap-3 py-2.5"
            style={idx < recommendations.length - 1 ? rowDividerStyle : undefined}
          >
            <Image source={{ uri: item.thumbnail }} style={{ width: 42, height: 42, borderRadius: 6 }} contentFit="cover" />
            <Pressable accessibilityRole="button" onPress={() => void playSearchItem(item)} className="flex-1 active:opacity-75">
              <Text className="text-[14px] font-medium text-foreground" numberOfLines={1}>
                {item.title}
              </Text>
              <Text className="text-[12px] text-foreground/60" numberOfLines={1}>
                {item.artist}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void addToQueue(item)}
              className="px-2 py-1 active:opacity-70"
            >
              <Text className="text-[12px] font-medium text-foreground/75">+ Q</Text>
            </Pressable>
            {playlists.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => addItemToPlaylist(item)}
                className="px-1.5 py-1 active:opacity-70"
              >
                <Text className="text-[12px] font-medium text-accent">+ PL</Text>
              </Pressable>
            ) : null}
          </View>
        ))
      )}
    </View>
  );

  const playlistsSection = (
    <View className="gap-2 rounded-[16px] px-4 py-3" style={sectionCardStyle}>
      <Text className="text-[15px] font-semibold text-foreground">Playlists</Text>
      <View
        className="flex-row items-center gap-2 rounded-full py-1 pl-3.5 pr-1.5"
        style={{ backgroundColor: "rgba(255, 255, 255, 0.06)" }}
      >
        <TextInput
          value={playlistName}
          onChangeText={setPlaylistName}
          placeholder="New playlist name…"
          placeholderTextColor="rgba(226, 232, 240, 0.5)"
          onSubmitEditing={createOrSavePlaylist}
          accessibilityLabel="Create playlist"
          className="flex-1 py-1.5 text-[14px] text-foreground"
        />
        <Pressable
          accessibilityRole="button"
          onPress={createOrSavePlaylist}
          className="rounded-full bg-white/10 px-3.5 py-1.5 active:opacity-80"
        >
          <Text className="text-[12px] font-medium text-foreground">
            {jam || queue.length > 0 ? "Save" : "Create"}
          </Text>
        </Pressable>
      </View>
      {playlists.length === 0 ? (
        <Text className="py-1 text-[13px] text-foreground/65">
          Create a playlist, then tap + PL on any song.
        </Text>
      ) : (
        playlists.map((pl, idx) => {
          const selected = (activePlaylistId ?? playlists[0]?.id) === pl.id;
          return (
            <Pressable
              key={pl.id}
              accessibilityRole="button"
              onPress={() => setActivePlaylistId(pl.id)}
              className="flex-row items-center justify-between gap-2 py-2.5"
              style={idx < playlists.length - 1 ? rowDividerStyle : undefined}
            >
              <View className="flex-1">
                <Text className="text-[14px] font-medium text-foreground" numberOfLines={1}>
                  {pl.name} {selected ? "•" : ""}
                </Text>
                <Text className="text-[12px] text-foreground/60">
                  {pl.tracks.length} {pl.tracks.length === 1 ? "song" : "songs"}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => loadPlaylist(pl)}
                className="px-2.5 py-1 active:opacity-75"
              >
                <Text className="text-[12px] font-semibold text-accent">Play</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${pl.name}`}
                onPress={() => deletePlaylist(pl.id)}
                className="px-2 py-1 active:opacity-70"
              >
                <Text className="text-[13px] text-foreground/55">✕</Text>
              </Pressable>
            </Pressable>
          );
        })
      )}
    </View>
  );

  return (
    <View className="px-margin pt-pause">
      {/* Header */}
      <View className="flex-row items-center justify-between gap-2 pb-2">
        <Display medium className="text-[22px] leading-[28px]">
          Music Player
        </Display>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tick();
            if (spotifyConnected) {
              disconnectSpotify();
              setSpotifyConnected(false);
              setError(null);
            } else if (isSpotifyConfigured()) {
              setError(null);
              void startSpotifyLogin().then((res) => {
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                setSpotifyConnected(true);
                if (spotifyQuery.trim().length >= 2) {
                  void runSearch("spotify");
                }
              });
            } else {
              setError(
                `Add EXPO_PUBLIC_SPOTIFY_CLIENT_ID in expo/eas.json & ${getSpotifyRedirectUri()} in Spotify Dashboard.`,
              );
            }
          }}
          className="rounded-full px-3.5 py-1.5 active:opacity-80"
          style={{
            backgroundColor: spotifyConnected ? "rgba(16, 185, 129, 0.2)" : "rgba(15, 16, 40, 0.78)",
            borderWidth: 1,
            borderColor: spotifyConnected ? "rgba(52, 211, 153, 0.55)" : "rgba(196, 181, 253, 0.35)",
          }}
        >
          <Text className="text-[12px] font-medium text-foreground">
            {spotifyConnected ? "Spotify Connected ✓" : "Connect Spotify"}
          </Text>
        </Pressable>
      </View>

      {/* Big Session Control Card */}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tick();
          const broadcastSession = (active: boolean) => {
            if (channelRef.current && userId) {
              if (active) {
                void channelRef.current.send({ type: "broadcast", event: "jam_request", payload: { fromId: userId } });
              }
              void channelRef.current.send({
                type: "broadcast",
                event: "session_state",
                payload: { fromId: userId, active },
              });
            }
          };
          if (inSession) {
            endSession(broadcastSession);
          } else {
            startSession(broadcastSession);
          }
        }}
        className="mb-3 flex-row items-center justify-between gap-3 rounded-[18px] px-4 py-3.5 active:opacity-85"
        style={{
          backgroundColor: inSession ? "rgba(139, 92, 246, 0.26)" : "rgba(15, 16, 40, 0.84)",
          borderWidth: 1.5,
          borderColor: inSession ? "#a78bfa" : "rgba(196, 181, 253, 0.32)",
        }}
      >
        <View className="flex-1 min-w-0">
          <Text className="text-[15px] font-bold text-foreground">
            {inSession
              ? partnerInSession
                ? "🎧 Session Live (Both Listening)"
                : "🎧 Session Live"
              : "🎧 Join Music Session"}
          </Text>
          <Text className="mt-0.5 text-[12px] text-foreground/75">
            {inSession
              ? "Music keeps playing on other pages & while minimized."
              : "Tap to keep music playing across pages & in background."}
          </Text>
        </View>
        <View
          className="rounded-full px-4 py-2"
          style={{
            backgroundColor: inSession ? "#ef4444" : "#8b5cf6",
          }}
        >
          <Text className="text-[12px] font-bold text-white">
            {inSession ? "End Session" : "Join Session"}
          </Text>
        </View>
      </Pressable>
      <Text
        className="pb-item text-[14px] text-foreground/90"
        style={{ textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
      >
        Search any song, build a shared queue, or save playlists together.
      </Text>
      {isSpotifyConfigured() && !spotifyConnected ? (
        <Text
          className="pb-2 text-[11px] text-foreground/80"
          style={{ textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
          selectable
        >
          Spotify Redirect URI: {getSpotifyRedirectUri()}
        </Text>
      ) : null}

      {/* Responsive 2-column layout: Left (Search, Player, Queue, History) | Right (Recommendations, Playlists) */}
      <View style={{ flexDirection: wide ? "row" : "column", gap: 20, alignItems: "flex-start" }}>
        {/* LEFT COLUMN */}
        <View style={{ flex: wide ? 1.35 : undefined, width: wide ? undefined : "100%" }}>
          {/* Unified Search & Link Bar */}
          <View style={{ zIndex: 30 }}>
            <View className="mb-2 flex-row items-center gap-4 px-1">
              {(
                [
                  { id: "spotify", label: "Spotify" },
                  { id: "youtube", label: "YouTube" },
                  { id: "link", label: "Paste link" },
                ] as const
              ).map((tab) => {
                const active = inputMode === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    accessibilityRole="button"
                    onPress={() => {
                      tick();
                      setInputMode(tab.id);
                      setResults([]);
                    }}
                    className="pb-1 active:opacity-75"
                    style={active ? { borderBottomWidth: 2, borderBottomColor: "#c4b5fd" } : undefined}
                  >
                    <Text className={active ? "text-[13px] font-semibold text-foreground" : "text-[13px] text-foreground/60"}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              className="flex-row items-center gap-2 rounded-full py-1 pl-4 pr-1.5"
              style={{ backgroundColor: "rgba(10, 12, 30, 0.72)" }}
            >
              <TextInput
                value={inputMode === "spotify" ? spotifyQuery : inputMode === "youtube" ? ytQuery : linkInput}
                onChangeText={(text) => {
                  if (inputMode === "spotify") {
                    setSpotifyQuery(text);
                    if (text && ytQuery) setYtQuery("");
                  } else if (inputMode === "youtube") {
                    setYtQuery(text);
                    if (text && spotifyQuery) setSpotifyQuery("");
                  } else {
                    setLinkInput(text);
                  }
                }}
                placeholder={
                  inputMode === "spotify"
                    ? "Search Spotify…"
                    : inputMode === "youtube"
                      ? "Search YouTube…"
                      : "Paste Spotify or YouTube link…"
                }
                placeholderTextColor="rgba(226, 232, 240, 0.5)"
                autoCapitalize="none"
                autoCorrect={false}
                onSubmitEditing={() => {
                  if (inputMode === "link") handleLinkPlay();
                  else void runSearch(inputMode);
                }}
                accessibilityLabel="Search or paste link"
                className="flex-1 py-2 text-[14px] text-foreground"
              />
              <Pressable
                accessibilityRole="button"
                disabled={searchingSource !== null}
                onPress={() => {
                  if (inputMode === "link") handleLinkPlay();
                  else void runSearch(inputMode);
                }}
                className="rounded-full bg-white/10 px-4 py-2 active:opacity-80"
              >
                <Text className="text-[12px] font-medium text-foreground">
                  {searchingSource ? "…" : inputMode === "link" ? "Play" : "Search"}
                </Text>
              </Pressable>
            </View>

            {inputMode === "spotify" ? renderResultsDropdown("spotify") : null}
            {inputMode === "youtube" ? renderResultsDropdown("youtube") : null}
          </View>

          {error ? <Text className="mt-2 text-[13px] text-destructive">{error}</Text> : null}

          {/* Active Synced Player */}
          {jam ? (
            <View
              className="mt-4 overflow-hidden rounded-[18px] p-3"
              style={{
                backgroundColor: "rgba(15, 16, 40, 0.72)",
                borderWidth: 1,
                borderColor: "rgba(196, 181, 253, 0.28)",
              }}
            >
              <View className="mb-2 flex-row items-center justify-between gap-2">
                <View className="flex-1">
                  <Text className="text-[14px] font-semibold text-foreground" numberOfLines={1}>
                    {jam.title}
                  </Text>
                  <Text className="text-[12px] text-accent" numberOfLines={1}>
                    {jam.artist}
                    {jam.byPartner && partner ? ` • put on by ${partner.displayName}` : " • synced"}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => syncAll({ jam: null })}
                  className="px-2 py-1 active:opacity-70"
                >
                  <Text className="text-[12px] text-muted-foreground">Stop</Text>
                </Pressable>
              </View>

              <JamEmbed
                jam={jam}
                clockOffsetMs={clockOffsetMs}
                spotifyConnected={spotifyConnected}
                onPlaybackChange={handlePlaybackChange}
                onTogglePlay={togglePlay}
                onEnded={handleTrackEnded}
                onEmbedError={() => void handleEmbedError()}
                onPrev={playPrevOrRestart}
                onNext={playNextInQueue}
                onSeekBy={seekBy}
                onToggleLoop={toggleLoop}
                hasPrev={history.length > 1}
                hasNext={queue.length > 0}
              />
            </View>
          ) : null}

          {wide ? (
            <>
              <View className="mt-5">{queueSection}</View>
              <View className="mt-5">{historySection}</View>
            </>
          ) : (
            <View className="mt-5 gap-5">
              {recommendedSection}
              {queueSection}
              {historySection}
              {playlistsSection}
            </View>
          )}
        </View>

        {wide ? (
          <View style={{ flex: 1, gap: 20 }}>
            {recommendedSection}
            {playlistsSection}
          </View>
        ) : null}
      </View>
    </View>
  );
}
