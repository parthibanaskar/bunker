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
import { audio } from "@/lib/audio";
import { useBunker } from "@/lib/bunker";
import { tick } from "@/lib/haptics";
import { liveJamSeconds, type JamState, type JamTrack } from "@/lib/jam";

const SESSION_KEY = "bunker.jam.session.v1";

type JamSessionContextValue = {
  jam: JamState | null;
  setJam: (next: JamState | null | ((prev: JamState | null) => JamState | null)) => void;
  queue: JamTrack[];
  setQueue: (next: JamTrack[] | ((prev: JamTrack[]) => JamTrack[])) => void;
  inSession: boolean;
  partnerInSession: boolean;
  setPartnerInSession: (v: boolean) => void;
  spotifyConnected: boolean;
  setSpotifyConnected: (v: boolean) => void;
  startSession: (onBroadcast?: (active: boolean) => void) => void;
  endSession: (onBroadcast?: (active: boolean) => void) => void;
  registerHandlers: (handlers: {
    onTogglePlay: () => void;
    onEnded: () => void;
    onNext: () => void;
    onPlaybackChange: (isPlaying: boolean, positionMs: number) => void;
    onEmbedError: () => void;
  }) => void;
};

const JamSessionCtx = createContext<JamSessionContextValue | null>(null);

export function JamSessionProvider({ children }: { children: ReactNode }) {
  const { clockOffsetMs, entered, roomPicked } = useBunker();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [jam, setJam] = useState<JamState | null>(null);
  const [queue, setQueue] = useState<JamTrack[]>([]);
  const [inSession, setInSession] = useState(false);
  const [partnerInSession, setPartnerInSession] = useState(false);
  const [spotifyConnected, setSpotifyConnected] = useState(false);

  const inSessionRef = useRef(inSession);
  inSessionRef.current = inSession;
  const jamRef = useRef(jam);
  jamRef.current = jam;
  const offsetRef = useRef(clockOffsetMs);
  offsetRef.current = clockOffsetMs;

  const handlersRef = useRef<{
    onTogglePlay: () => void;
    onEnded: () => void;
    onNext: () => void;
    onPlaybackChange: (isPlaying: boolean, positionMs: number) => void;
    onEmbedError: () => void;
  }>({
    onTogglePlay: () => {},
    onEnded: () => {},
    onNext: () => {},
    onPlaybackChange: () => {},
    onEmbedError: () => {},
  });

  const registerHandlers = useCallback((h: typeof handlersRef.current) => {
    handlersRef.current = h;
  }, []);

  const applyAudioSessionMode = useCallback((bgEnabled: boolean) => {
    void audio?.setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: bgEnabled,
      interruptionMode: "mixWithOthers",
    }).catch(() => {});
  }, []);

  // Load saved session preference on launch.
  useEffect(() => {
    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => {
        const active = raw === "1";
        setInSession(active);
        applyAudioSessionMode(active);
      })
      .catch(() => {});
  }, [applyAudioSessionMode]);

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

  const startSession = useCallback(
    (onBroadcast?: (active: boolean) => void) => {
      setInSession(true);
      void AsyncStorage.setItem(SESSION_KEY, "1").catch(() => {});
      applyAudioSessionMode(true);
      onBroadcast?.(true);
    },
    [applyAudioSessionMode],
  );

  const endSession = useCallback(
    (onBroadcast?: (active: boolean) => void) => {
      setInSession(false);
      void AsyncStorage.setItem(SESSION_KEY, "0").catch(() => {});
      applyAudioSessionMode(false);
      pauseActiveJam();
      onBroadcast?.(false);
    },
    [applyAudioSessionMode, pauseActiveJam],
  );

  const value = useMemo<JamSessionContextValue>(
    () => ({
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
    }),
    [
      endSession,
      inSession,
      jam,
      partnerInSession,
      queue,
      registerHandlers,
      spotifyConnected,
      startSession,
    ],
  );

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
              onPlaybackChange={(playing, posMs) => handlersRef.current.onPlaybackChange(playing, posMs)}
              onTogglePlay={() => handlersRef.current.onTogglePlay()}
              onEnded={() => handlersRef.current.onEnded()}
              onEmbedError={() => handlersRef.current.onEmbedError()}
              onNext={() => handlersRef.current.onNext()}
              hasNext={queue.length > 0}
            />
          </View>

          <View
            className="flex-row items-center gap-2.5 rounded-[18px] px-3.5 py-2.5"
            style={{
              backgroundColor: "rgba(15, 16, 40, 0.94)",
              borderWidth: 1,
              borderColor: "rgba(167, 139, 250, 0.45)",
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                router.push("/(tabs)/music");
              }}
              className="flex-1 min-w-0"
            >
              <Text className="text-[10px] font-bold uppercase tracking-wider text-accent">
                🎧 Session Active
              </Text>
              <Text className="text-[13px] font-semibold text-foreground" numberOfLines={1}>
                {jam.title}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                handlersRef.current.onTogglePlay();
              }}
              className="rounded-full bg-primary px-3 py-1.5 active:opacity-80"
            >
              <Text className="text-[12px] font-bold text-primary-foreground">
                {jam.isPlaying ? "Pause" : "Play"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                endSession();
              }}
              className="rounded-full bg-destructive/80 px-3 py-1.5 active:opacity-80"
            >
              <Text className="text-[12px] font-semibold text-white">End</Text>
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
