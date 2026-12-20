import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { supabase } from "@/integrations/supabase/client";

import { setActiveBunkerId } from "./api-client";
import { getHome, type GetHomeOutput, heartbeat } from "./api.gen";
import { tick } from "./haptics";
import { useSession } from "./supabase-auth";

const LAST_ROOM_KEY = "bunker:selected_room_id";
const GATE_STATE_KEY = "bunker:gate_state:v1";
const LONG_AWAY_MS = 15 * 60 * 1000;

type StoredGateState = {
  userId: string;
  lastActiveAt: number;
};

function parseGateState(raw: string | null): StoredGateState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const rec = Object.fromEntries(Object.entries(parsed));
    if (typeof rec["userId"] === "string" && typeof rec["lastActiveAt"] === "number") {
      return { userId: rec["userId"], lastActiveAt: rec["lastActiveAt"] };
    }
    return null;
  } catch {
    return null;
  }
}

export type Home = GetHomeOutput;
export type DoorbellEvent =
  | "messages_changed"
  | "music_states_changed"
  | "games_changed"
  | "bunkers_changed"
  | "bunker_members_changed"
  | "journal_entries_changed"
  | "time_capsules_changed"
  | "wishes_changed"
  | "daily_answers_changed";
const EVENTS: DoorbellEvent[] = [
  "messages_changed",
  "music_states_changed",
  "games_changed",
  "bunkers_changed",
  "bunker_members_changed",
  "journal_entries_changed",
  "time_capsules_changed",
  "wishes_changed",
  "daily_answers_changed",
];

type Listener = (event: DoorbellEvent | "resync") => void;

type BunkerContext = {
  session: Session | null;
  // True until the first answer about who is signed in and which bunker they live in.
  loading: boolean;
  failed: boolean;
  home: Home | null;
  // Milliseconds to add to this phone's clock to get the server's.
  clockOffsetMs: number;
  entered: boolean;
  roomPicked: boolean;
  enterBunker: () => void;
  selectRoom: (bunkerId: string) => Promise<void>;
  leaveRoom: () => void;
  hugging: boolean;
  hugVariant: number;
  sendHug: () => void;
  refresh: () => Promise<void>;
  setHome: (update: (home: Home) => Home) => void;
  listen: (listener: Listener) => () => void;
};

const Ctx = createContext<BunkerContext | null>(null);

export function BunkerProvider({ children }: { children: ReactNode }) {
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const [home, setHomeState] = useState<Home | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [entered, setEntered] = useState(false);
  const [roomPicked, setRoomPicked] = useState(false);
  const [hugging, setHugging] = useState(false);
  const [hugVariant, setHugVariant] = useState(0);
  const hugCount = useRef(0);
  const hugTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hugChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const listeners = useRef(new Set<Listener>());
  const backgroundedAtRef = useRef<number | null>(null);
  const enteredRef = useRef(entered);
  enteredRef.current = entered;

  const saveGateTimestamp = useCallback((uid: string) => {
    const payload: StoredGateState = { userId: uid, lastActiveAt: Date.now() };
    void AsyncStorage.setItem(GATE_STATE_KEY, JSON.stringify(payload)).catch(() => {});
  }, []);

  const triggerHug = useCallback((variant: number) => {
    setHugVariant(((variant % 3) + 3) % 3);
    setHugging(true);
    if (hugTimer.current) clearTimeout(hugTimer.current);
    hugTimer.current = setTimeout(() => {
      setHugging(false);
      hugTimer.current = null;
    }, 4500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [savedId, rawGate] = await Promise.all([
        AsyncStorage.getItem(LAST_ROOM_KEY).catch(() => null),
        AsyncStorage.getItem(GATE_STATE_KEY).catch(() => null),
      ]);
      if (savedId) setActiveBunkerId(savedId);
      const gate = parseGateState(rawGate);
      if (userId && gate && gate.userId === userId && Date.now() - gate.lastActiveAt < LONG_AWAY_MS) {
        setRoomPicked(true);
        setEntered(true);
      }
      const next = await getHome();
      if (next.bunker?.id) setActiveBunkerId(next.bunker.id);
      setClockOffsetMs(new Date(next.serverNow).getTime() - Date.now());
      setHomeState(next);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setHomeLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (sessionLoading) return;
    if (!userId) {
      setActiveBunkerId(null);
      setHomeState(null);
      setHomeLoading(false);
      setEntered(false);
      setRoomPicked(false);
      void AsyncStorage.removeItem(GATE_STATE_KEY).catch(() => {});
      return;
    }
    setHomeLoading(true);
    void refresh();
  }, [userId, sessionLoading, refresh]);

  // Check in while the app is open, so the partner sees "here now"; and re-read who is home.
  useEffect(() => {
    if (!userId) return;
    const beat = () => {
      if (AppState.currentState !== "active") return;
      heartbeat().catch(() => {});
      refresh();
    };
    heartbeat().catch(() => {});
    const timer = setInterval(beat, 25_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") {
        backgroundedAtRef.current = Date.now();
        if (enteredRef.current) saveGateTimestamp(userId);
        return;
      }
      if (state !== "active") return;
      const awaySince = backgroundedAtRef.current;
      backgroundedAtRef.current = null;
      if (enteredRef.current && awaySince !== null && Date.now() - awaySince >= LONG_AWAY_MS) {
        setEntered(false);
        setRoomPicked(false);
        void AsyncStorage.removeItem(GATE_STATE_KEY).catch(() => {});
      } else if (enteredRef.current) {
        saveGateTimestamp(userId);
      }
      beat();
      listeners.current.forEach((l) => l("resync"));
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [userId, refresh, saveGateTimestamp]);

  // The doorbell: the server rings this private topic whenever something in the bunker changes. It carries no data.
  useEffect(() => {
    if (!userId) return;
    let subscribedBefore = false;
    let channel = supabase.channel(`user:${userId}`, { config: { private: true } });
    for (const event of EVENTS) {
      channel = channel.on("broadcast", { event }, () => {
        if (event === "bunkers_changed" || event === "bunker_members_changed") refresh();
        listeners.current.forEach((l) => l(event));
      });
    }
    channel.subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      if (subscribedBefore) listeners.current.forEach((l) => l("resync"));
      subscribedBefore = true;
    });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const bunkerId = home?.bunker?.id ?? null;

  // Real-time bunker channel for instant two-way interactions like hugging.
  useEffect(() => {
    if (!bunkerId || !userId) {
      hugChannelRef.current = null;
      return;
    }
    const channel = supabase.channel(`bunker:${bunkerId}`);
    channel
      .on("broadcast", { event: "hug" }, (msg) => {
        const payload = typeof msg.payload === "object" && msg.payload !== null ? (msg.payload as Record<string, unknown>) : null;
        if (!payload || payload.fromId === userId) return;
        const variant = typeof payload.variant === "number" ? payload.variant : 0;
        tick();
        triggerHug(variant);
      })
      .subscribe();
    hugChannelRef.current = channel;
    return () => {
      hugChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [bunkerId, triggerHug, userId]);

  const sendHug = useCallback(() => {
    const nextVariant = hugCount.current % 3;
    hugCount.current += 1;
    tick();
    triggerHug(nextVariant);
    if (hugChannelRef.current && userId) {
      void hugChannelRef.current.send({
        type: "broadcast",
        event: "hug",
        payload: { fromId: userId, variant: nextVariant, at: Date.now() },
      });
    }
  }, [triggerHug, userId]);

  const enterBunker = useCallback(() => {
    setEntered(true);
    if (userId) saveGateTimestamp(userId);
  }, [saveGateTimestamp, userId]);
  const selectRoom = useCallback(
    async (nextBunkerId: string) => {
      setActiveBunkerId(nextBunkerId);
      await AsyncStorage.setItem(LAST_ROOM_KEY, nextBunkerId).catch(() => {});
      await refresh();
      setRoomPicked(true);
    },
    [refresh],
  );
  const leaveRoom = useCallback(() => {
    setEntered(false);
    setRoomPicked(false);
    void AsyncStorage.removeItem(GATE_STATE_KEY).catch(() => {});
  }, []);
  const setHome = useCallback((update: (home: Home) => Home) => setHomeState((h) => (h ? update(h) : h)), []);
  const listen = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const value = useMemo(
    () => ({
      session,
      loading: sessionLoading || (userId !== null && homeLoading),
      failed,
      home,
      clockOffsetMs,
      entered,
      roomPicked,
      enterBunker,
      selectRoom,
      leaveRoom,
      hugging,
      hugVariant,
      sendHug,
      refresh,
      setHome,
      listen,
    }),
    [session, sessionLoading, userId, homeLoading, failed, home, clockOffsetMs, entered, roomPicked, enterBunker, selectRoom, leaveRoom, hugging, hugVariant, sendHug, refresh, setHome, listen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBunker(): BunkerContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBunker needs BunkerProvider");
  return ctx;
}

/** Runs `onRing` when the bunker's doorbell rings for one of `events`, and after a reconnect or a return to the app. */
export function useDoorbell(events: DoorbellEvent[], onRing: () => void) {
  const { listen } = useBunker();
  const latest = useRef(onRing);
  latest.current = onRing;
  const key = events.join(",");
  useEffect(
    () =>
      listen((event) => {
        if (event === "resync" || key.split(",").includes(event)) latest.current();
      }),
    [listen, key],
  );
}
