import type { AudioPlayer } from "expo-audio";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { getMusic, type GetMusicOutput, setMusic, type SetMusicInput } from "./api.gen";
import { audio, audioAvailable } from "./audio";
import { useBunker, useDoorbell } from "./bunker";
import { useJamSession } from "./jam-session";
import { ambientSounds, livePositionMs, trackById, tracks } from "./tracks";

type MusicContext = {
  ready: boolean;
  failed: boolean;
  trackId: string;
  isPlaying: boolean;
  ambient: Record<string, number>;
  // True when the last change came from the partner's phone.
  byPartner: boolean;
  soundAvailable: boolean;
  toggle: () => void;
  select: (trackId: string) => void;
  next: () => void;
  setAmbient: (id: string, level: number) => void;
  reload: () => void;
};

const Ctx = createContext<MusicContext | null>(null);

type Shared = { trackId: string; isPlaying: boolean; positionMs: number; updatedAtMs: number; ambient: Record<string, number>; byPartner: boolean };

export function MusicProvider({ children }: { children: ReactNode }) {
  const { home, clockOffsetMs } = useBunker();
  const { inSession } = useJamSession();
  const active = Boolean(home?.bunker);
  const [shared, setShared] = useState<Shared | null>(null);
  const [failed, setFailed] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const loadedTrack = useRef<string | null>(null);
  const ambientPlayers = useRef<Record<string, AudioPlayer>>({});
  const offset = useRef(clockOffsetMs);
  offset.current = clockOffsetMs;
  // Answers from before this number are stale: a newer local change is already on screen.
  const writes = useRef(0);

  const accept = useCallback((s: GetMusicOutput) => {
    offset.current = new Date(s.serverNow).getTime() - Date.now();
    setShared({
      trackId: s.trackId,
      isPlaying: s.isPlaying,
      positionMs: s.positionMs,
      updatedAtMs: new Date(s.updatedAt).getTime(),
      ambient: Object.fromEntries(Object.entries(s.ambient).filter((e): e is [string, number] => typeof e[1] === "number")),
      byPartner: !s.updatedByMe,
    });
    setFailed(false);
  }, []);

  const load = useCallback(() => {
    const at = writes.current;
    getMusic()
      .then((s) => {
        if (at === writes.current) accept(s);
      })
      .catch(() => setFailed(true));
  }, [accept]);

  useEffect(() => {
    if (!active) {
      setShared(null);
      return;
    }
    load();
  }, [active, load]);
  useDoorbell(["music_states_changed"], () => {
    if (active) load();
  });

  useEffect(() => {
    audio?.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: "mixWithOthers" }).catch(() => {});
    return () => {
      player.current?.remove();
      Object.values(ambientPlayers.current).forEach((p) => p.remove());
    };
  }, []);

  // Make this phone's speaker match what the bunker agreed on — only while in a Music Session.
  useEffect(() => {
    if (!audio) return;
    if (!shared || !inSession) {
      player.current?.pause();
      Object.values(ambientPlayers.current).forEach((p) => p.pause());
      return;
    }
    const track = trackById(shared.trackId);
    try {
      if (!player.current) {
        player.current = audio.createAudioPlayer(track.audio);
        player.current.loop = true;
        loadedTrack.current = track.id;
      } else if (loadedTrack.current !== track.id) {
        player.current.replace(track.audio);
        loadedTrack.current = track.id;
      }
      const target = livePositionMs(shared, Date.now() + offset.current, track.durationMs) / 1000;
      if (Math.abs(player.current.currentTime - target) > 0.6) player.current.seekTo(target).catch(() => {});
      if (shared.isPlaying) player.current.play();
      else player.current.pause();

      for (const sound of ambientSounds) {
        const level = shared.ambient[sound.id] ?? 0;
        let p = ambientPlayers.current[sound.id];
        if (level > 0 && !p) {
          p = audio.createAudioPlayer(sound.audio);
          p.loop = true;
          ambientPlayers.current[sound.id] = p;
        }
        if (!p) continue;
        p.volume = level * 0.8;
        if (level > 0) p.play();
        else p.pause();
      }
    } catch {
      // Sound is a nicety here; the shared state on screen stays right without it.
    }
  }, [inSession, shared]);

  const change = useCallback(
    (patch: SetMusicInput, local: Partial<Shared>) => {
      writes.current += 1;
      const at = writes.current;
      setShared((s) => (s ? { ...s, ...local, updatedAtMs: Date.now() + offset.current, byPartner: false } : s));
      setMusic(patch)
        .then((s) => {
          if (at === writes.current) accept(s);
        })
        .catch(() => {
          if (at === writes.current) load();
        });
    },
    [accept, load],
  );

  const value = useMemo<MusicContext>(() => {
    const now = () => Date.now() + offset.current;
    const position = (s: Shared) => Math.round(livePositionMs(s, now(), trackById(s.trackId).durationMs));
    const select = (trackId: string) => change({ trackId, positionMs: 0, isPlaying: true }, { trackId, positionMs: 0, isPlaying: true });
    return {
      ready: shared !== null,
      failed,
      trackId: shared?.trackId ?? tracks[0].id,
      isPlaying: shared?.isPlaying ?? false,
      ambient: shared?.ambient ?? {},
      byPartner: shared?.byPartner ?? false,
      soundAvailable: audioAvailable,
      toggle: () => {
        if (!shared) return;
        const positionMs = position(shared);
        change({ isPlaying: !shared.isPlaying, positionMs }, { isPlaying: !shared.isPlaying, positionMs });
      },
      select,
      next: () => {
        if (!shared) return;
        const i = tracks.findIndex((t) => t.id === shared.trackId);
        select(tracks[(i + 1) % tracks.length]!.id);
      },
      setAmbient: (id, level) => {
        if (!shared) return;
        const ambient = { ...shared.ambient, [id]: level };
        // Keep the track where it is: only the mix changes.
        change({ ambient, positionMs: position(shared) }, { ambient, positionMs: position(shared) });
      },
      reload: load,
    };
  }, [shared, failed, change, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMusic(): MusicContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useMusic needs MusicProvider");
  return ctx;
}
