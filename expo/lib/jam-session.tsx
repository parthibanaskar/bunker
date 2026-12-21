import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname, useRouter } from "expo-router";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { JamEmbed } from "@/components/bunker/JamEmbed";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { audio } from "@/lib/audio";
import { useBunker } from "@/lib/bunker";
import { tick } from "@/lib/haptics";
import { liveJamSeconds, type JamPlaylist, type JamState, type JamTrack } from "@/lib/jam";
import { stopPianoMusic } from "@/lib/piano-music";

const SESSION_KEY = "bunker.jam.session.v1";
const PLAYLISTS_KEY = "bunker.jam.playlists.v1";
const SESSION_KEEPALIVE_AUDIO: unknown = require("../assets/audio/hum.mp3");

type SyncPatch = {
  jam?: JamState | null;
  queue?: JamTrack[];
  playlists?: JamPlaylist[];
};

type JamSessionContextValue = {
  jam: JamState | null;
  queue: JamTrack[];
  playlists: JamPlaylist[];
  inSession: boolean;
  partnerInSession: boolean;
  spotifyConnected: boolean;
  setSpotifyConnected: (v: boolean) => void;
  syncAll: (patch: SyncPatch) => void;
  persistPlaylists: (next: JamPlaylist[]) => void;
  togglePlay: () => void;
  playNextInQueue: () => void;
  playPrevOrRestart: (history: JamTrack[], onPlayPrev: (track: JamTrack) => void) => void;
  seekBy: (deltaMs: number) => void;
  toggleLoop: () => void;
  handleTrackEnded: () => void;
  handlePlaybackChange: (isPlaying: boolean, positionMs: number) => void;
  startSession: () => void;
  endSession: () => void;
  registerEmbedError: (fn: () => void) => void;
};

const JamSessionCtx = createContext<JamSessionContextValue | null>(null);

export function JamSessionProvider({ children }: { children: ReactNode }) {
  const { session, home, clockOffsetMs, entered, roomPicked } = useBunker();
  const userId = session?.user.id ?? null;
  const bunkerId = home?.bunker?.id ?? null;
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [jam, setJam] = useState<JamState | null>(null);
  const [queue, setQueue] = useState<JamTrack[]>([]);
  const [playlists, setPlaylists] = useState<JamPlaylist[]>([]);
  const [inSession, setInSession] = useState(false);
  const [partnerInSession, setPartnerInSession] = useState(false);
  const [spotifyConnected, setSpotifyConnected] = useState(false);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const inSessionRef = useRef(inSession);
  inSessionRef.current = inSession;
  const jamRef = useRef(jam);
  jamRef.current = jam;
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const playlistsRef = useRef(playlists);
  playlistsRef.current = playlists;
  const offsetRef = useRef(clockOffsetMs);
  offsetRef.current = clockOffsetMs;
  const embedErrorRef = useRef<() => void>(() => {});
  const lockPlayerRef = useRef<ReturnType<NonNullable<typeof audio>["createAudioPlayer"]> | null>(null);
  const lockLastPlayingRef = useRef<boolean>(false);

  const registerEmbedError = useCallback((fn: () => void) => {
    embedErrorRef.current = fn;
  }, []);

  const persistPlaylists = useCallback((next: JamPlaylist[]) => {
    setPlaylists(next);
    void AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const applyAudioSessionMode = useCallback((bgEnabled: boolean) => {
    void audio
      ?.setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: bgEnabled,
        interruptionMode: "mixWithOthers",
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(PLAYLISTS_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) setPlaylists(parsed as JamPlaylist[]);
      })
      .catch(() => {});

    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => {
        const active = raw === "1";
        setInSession(active);
        applyAudioSessionMode(active);
      })
      .catch(() => {});
  }, [applyAudioSessionMode]);

  // Android Notification Shade / Lock-Screen Media Controls while inSession is active.
  useEffect(() => {
    if (!audio) return;
    const teardownLockPlayer = () => {
      const p = lockPlayerRef.current;
      if (!p) return;
      lockPlayerRef.current = null;
      try {
        p.clearLockScreenControls();
        p.pause();
        p.remove();
      } catch {
        // Ignore teardown errors.
      }
    };

    if (!inSession || !jam) {
      teardownLockPlayer();
      return;
    }

    const metadata = {
      title: jam.title,
      artist: jam.artist,
      albumTitle: partnerInSession ? "BUNKER Session • Both Live" : "BUNKER Session",
      ...(jam.thumbnail ? { artworkUrl: jam.thumbnail } : {}),
    };

    try {
      if (!lockPlayerRef.current && (typeof SESSION_KEEPALIVE_AUDIO === "number" || typeof SESSION_KEEPALIVE_AUDIO === "string")) {
        const p = audio.createAudioPlayer(SESSION_KEEPALIVE_AUDIO);
        p.loop = true;
        p.volume = 0.001;
        lockPlayerRef.current = p;
        p.setActiveForLockScreen(true, metadata, { showSeekForward: true, showSeekBackward: true });
        lockLastPlayingRef.current = jam.isPlaying;
        p.addListener("playbackStatusUpdate", (status) => {
          if (typeof status.playing === "boolean" && status.playing !== lockLastPlayingRef.current) {
            lockLastPlayingRef.current = status.playing;
            const cur = jamRef.current;
            if (cur && cur.isPlaying !== status.playing) {
              const posMs = Math.round(liveJamSeconds(cur, Date.now() + offsetRef.current) * 1000);
              syncAll({
                jam: {
                  ...cur,
                  isPlaying: status.playing,
                  positionMs: posMs,
                  updatedAtMs: Date.now() + offsetRef.current,
                  byPartner: false,
                },
              });
            }
          }
        });
      } else if (lockPlayerRef.current) {
        lockPlayerRef.current.updateLockScreenMetadata(metadata);
      }

      if (lockPlayerRef.current) {
        lockLastPlayingRef.current = jam.isPlaying;
        if (jam.isPlaying) lockPlayerRef.current.play();
        else lockPlayerRef.current.pause();
      }
    } catch {
      // Ignore if native lock-screen controls are unavailable on this build.
    }

    return () => {
      if (!inSessionRef.current) teardownLockPlayer();
    };
  }, [inSession, jam, partnerInSession, syncAll]);

  useEffect(() => {
    return () => {
      const p = lockPlayerRef.current;
      if (p) {
        try {
          p.clearLockScreenControls();
          p.pause();
          p.remove();
        } catch {
          // Ignore cleanup errors.
        }
        lockPlayerRef.current = null;
      }
    };
  }, []);

  // Persistent real-time bunker jam sync across the entire app (all tabs, games, and background).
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
          if (incomingJam && inSessionRef.current) stopPianoMusic();
          setJam(
            incomingJam
              ? {
                  ...incomingJam,
                  // Only play audio on this phone when the user has joined the session.
                  isPlaying: inSessionRef.current ? incomingJam.isPlaying : false,
                  byPartner: true,
                }
              : null,
          );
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
        const curJam = jamRef.current;
        const curQueue = queueRef.current;
        const curPlaylists = playlistsRef.current;
        if (!curJam && curQueue.length === 0) return;
        const syncedJam = curJam
          ? {
              ...curJam,
              positionMs: Math.round(liveJamSeconds(curJam, Date.now() + offsetRef.current) * 1000),
              updatedAtMs: Date.now() + offsetRef.current,
            }
          : null;
        void channel.send({
          type: "broadcast",
          event: "jam_sync",
          payload: { jam: syncedJam, queue: curQueue, playlists: curPlaylists, fromId: userId },
        });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.send({ type: "broadcast", event: "jam_request", payload: { fromId: userId } });
          if (inSessionRef.current) {
            void channel.send({
              type: "broadcast",
              event: "session_state",
              payload: { fromId: userId, active: true },
            });
          }
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [bunkerId, persistPlaylists, userId]);

  const syncAll = useCallback(
    (next: SyncPatch) => {
      const nextJam = next.jam !== undefined ? next.jam : jamRef.current;
      const nextQueue = next.queue !== undefined ? next.queue : queueRef.current;
      const nextPlaylists = next.playlists !== undefined ? next.playlists : playlistsRef.current;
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
    },
    [persistPlaylists, userId],
  );

  const pauseActiveJam = useCallback(() => {
    const cur = jamRef.current;
    if (!cur || !cur.isPlaying) return;
    const posMs = Math.round(liveJamSeconds(cur, Date.now() + offsetRef.current) * 1000);
    setJam({
      ...cur,
      isPlaying: false,
      positionMs: posMs,
      updatedAtMs: Date.now() + offsetRef.current,
      byPartner: false,
    });
  }, []);

  const isMusicRoute = pathname === "/music" || pathname === "/(tabs)/music";

  // When NOT in a session, leaving the Music page stops playback.
  useEffect(() => {
    if (!inSession && !isMusicRoute) {
      pauseActiveJam();
    }
  }, [inSession, isMusicRoute, pauseActiveJam]);

  // When NOT in a session, minimizing/backgrounding the app stops playback.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" && !inSessionRef.current) {
        pauseActiveJam();
      }
    });
    return () => sub.remove();
  }, [pauseActiveJam]);

  const togglePlay = useCallback(() => {
    const cur = jamRef.current;
    if (!cur) return;
    tick();
    const posMs = Math.round(liveJamSeconds(cur, Date.now() + offsetRef.current) * 1000);
    syncAll({
      jam: {
        ...cur,
        isPlaying: !cur.isPlaying,
        positionMs: posMs,
        updatedAtMs: Date.now() + offsetRef.current,
        byPartner: false,
      },
    });
  }, [syncAll]);

  const playNextInQueue = useCallback(() => {
    const q = queueRef.current;
    if (q.length === 0) return;
    const [first, ...rest] = q;
    if (!first) return;
    stopPianoMusic();
    syncAll({
      jam: {
        ...first,
        isPlaying: true,
        positionMs: 0,
        updatedAtMs: Date.now() + offsetRef.current,
        loop: jamRef.current?.loop ?? false,
        byPartner: false,
      },
      queue: rest,
    });
  }, [syncAll]);

  const playPrevOrRestart = useCallback(
    (history: JamTrack[], onPlayPrev: (track: JamTrack) => void) => {
      const cur = jamRef.current;
      if (!cur) return;
      tick();
      const posMs = liveJamSeconds(cur, Date.now() + offsetRef.current) * 1000;
      if (posMs > 4000 || history.length < 2) {
        syncAll({
          jam: {
            ...cur,
            isPlaying: true,
            positionMs: 0,
            updatedAtMs: Date.now() + offsetRef.current,
            byPartner: false,
          },
        });
        return;
      }
      const prev = history[1];
      if (prev) onPlayPrev(prev);
    },
    [syncAll],
  );

  const seekBy = useCallback(
    (deltaMs: number) => {
      const cur = jamRef.current;
      if (!cur) return;
      tick();
      const curMs = liveJamSeconds(cur, Date.now() + offsetRef.current) * 1000;
      const nextMs = Math.max(0, Math.round(curMs + deltaMs));
      syncAll({
        jam: {
          ...cur,
          positionMs: nextMs,
          updatedAtMs: Date.now() + offsetRef.current,
          byPartner: false,
        },
      });
    },
    [syncAll],
  );

  const toggleLoop = useCallback(() => {
    const cur = jamRef.current;
    if (!cur) return;
    tick();
    const posMs = Math.round(liveJamSeconds(cur, Date.now() + offsetRef.current) * 1000);
    syncAll({
      jam: {
        ...cur,
        positionMs: posMs,
        updatedAtMs: Date.now() + offsetRef.current,
        loop: !cur.loop,
        byPartner: false,
      },
    });
  }, [syncAll]);

  const handleTrackEnded = useCallback(() => {
    const cur = jamRef.current;
    if (cur?.loop) {
      syncAll({
        jam: {
          ...cur,
          isPlaying: true,
          positionMs: 0,
          updatedAtMs: Date.now() + offsetRef.current,
          byPartner: false,
        },
      });
      return;
    }
    playNextInQueue();
  }, [playNextInQueue, syncAll]);

  const handlePlaybackChange = useCallback(
    (isPlaying: boolean, positionMs: number) => {
      const cur = jamRef.current;
      if (!cur) return;
      syncAll({
        jam: {
          ...cur,
          isPlaying,
          positionMs,
          updatedAtMs: Date.now() + offsetRef.current,
          byPartner: false,
        },
      });
    },
    [syncAll],
  );

  const startSession = useCallback(() => {
    setInSession(true);
    void AsyncStorage.setItem(SESSION_KEY, "1").catch(() => {});
    applyAudioSessionMode(true);
    if (jamRef.current && !jamRef.current.isPlaying) {
      syncAll({
        jam: {
          ...jamRef.current,
          isPlaying: true,
          updatedAtMs: Date.now() + offsetRef.current,
          byPartner: false,
        },
      });
    }
    if (channelRef.current && userId) {
      void channelRef.current.send({ type: "broadcast", event: "jam_request", payload: { fromId: userId } });
      void channelRef.current.send({
        type: "broadcast",
        event: "session_state",
        payload: { fromId: userId, active: true },
      });
    }
  }, [applyAudioSessionMode, syncAll, userId]);

  const endSession = useCallback(() => {
    setInSession(false);
    void AsyncStorage.setItem(SESSION_KEY, "0").catch(() => {});
    applyAudioSessionMode(false);
    pauseActiveJam();
    if (channelRef.current && userId) {
      void channelRef.current.send({
        type: "broadcast",
        event: "session_state",
        payload: { fromId: userId, active: false },
      });
    }
  }, [applyAudioSessionMode, pauseActiveJam, userId]);

  const value = useMemo<JamSessionContextValue>(
    () => ({
      jam,
      queue,
      playlists,
      inSession,
      partnerInSession,
      spotifyConnected,
      setSpotifyConnected,
      syncAll,
      persistPlaylists,
      togglePlay,
      playNextInQueue,
      playPrevOrRestart,
      seekBy,
      toggleLoop,
      handleTrackEnded,
      handlePlaybackChange,
      startSession,
      endSession,
      registerEmbedError,
    }),
    [
      endSession,
      handlePlaybackChange,
      handleTrackEnded,
      inSession,
      jam,
      partnerInSession,
      persistPlaylists,
      playNextInQueue,
      playPrevOrRestart,
      playlists,
      queue,
      registerEmbedError,
      seekBy,
      spotifyConnected,
      startSession,
      syncAll,
      toggleLoop,
      togglePlay,
    ],
  );

  // Floating Mini-Player only appears when inSession is ON, and hides completely when session is OFF.
  const showFloatingSession = inSession && entered && roomPicked && jam !== null && !isMusicRoute;

  return (
    <JamSessionCtx.Provider value={value}>
      {children}
      {showFloatingSession && jam ? (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            bottom: Math.max(insets.bottom + 74, 82),
            zIndex: 60,
          }}
        >
          {/* Off-screen persistent player keeps audio alive across every screen & minimize while in session */}
          <View
            pointerEvents="none"
            style={{ position: "absolute", width: 2, height: 2, opacity: 0.01, overflow: "hidden" }}
          >
            <JamEmbed
              jam={jam}
              clockOffsetMs={clockOffsetMs}
              spotifyConnected={spotifyConnected}
              onPlaybackChange={handlePlaybackChange}
              onTogglePlay={togglePlay}
              onEnded={handleTrackEnded}
              onEmbedError={() => embedErrorRef.current()}
              onNext={playNextInQueue}
              hasNext={queue.length > 0}
            />
          </View>

          <View
            className="flex-row items-center gap-1.5 rounded-[18px] px-3 py-2"
            style={{
              backgroundColor: "rgba(15, 16, 40, 0.95)",
              borderWidth: 1,
              borderColor: "rgba(167, 139, 250, 0.48)",
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                router.push("/(tabs)/music");
              }}
              className="flex-1 min-w-0 pr-1"
            >
              <Text className="text-[10px] font-bold uppercase tracking-wider text-accent">
                🎧 Session {partnerInSession ? "• Both Live" : "• Live"}
              </Text>
              <Text className="text-[13px] font-semibold text-foreground" numberOfLines={1}>
                {jam.title}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Restart song"
              onPress={() => {
                tick();
                syncAll({
                  jam: {
                    ...jam,
                    isPlaying: true,
                    positionMs: 0,
                    updatedAtMs: Date.now() + offsetRef.current,
                    byPartner: false,
                  },
                });
              }}
              className="rounded-full bg-secondary/80 px-2.5 py-1.5 active:opacity-75"
            >
              <Text className="text-[11px] font-semibold text-foreground">⏮</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={togglePlay}
              className="rounded-full bg-primary px-3 py-1.5 active:opacity-80"
            >
              <Text className="text-[12px] font-bold text-primary-foreground">
                {jam.isPlaying ? "Pause" : "Play"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next song"
              disabled={queue.length === 0}
              onPress={playNextInQueue}
              className="rounded-full bg-secondary/80 px-2.5 py-1.5 active:opacity-75"
              style={{ opacity: queue.length > 0 ? 1 : 0.4 }}
            >
              <Text className="text-[11px] font-semibold text-foreground">⏭</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                endSession();
              }}
              className="rounded-full bg-destructive/85 px-2.5 py-1.5 active:opacity-80"
            >
              <Text className="text-[11px] font-bold text-white">End</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </JamSessionCtx.Provider>
  );
}

export function useJamSession(): JamSessionContextValue {
  const ctx = useContext(JamSessionCtx);
  if (!ctx) throw new Error("useJamSession needs JamSessionProvider");
  return ctx;
}
