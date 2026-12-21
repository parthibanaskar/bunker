import type { AudioPlayer } from "expo-audio";

import { audio } from "@/lib/audio";

const playerPool = new Map<number | string, AudioPlayer>();
const lastPlayedAt = new Map<number | string, number>();

/**
 * Reuse one native AudioPlayer per asset and throttle rapid physics-collision SFX
 * so burst collisions (like Pool/Carrom break shots) never exhaust Android ExoPlayer memory.
 */
export function playPooledSfx(src: number | string, volume = 0.8, minIntervalMs = 55): void {
  if (!audio) return;
  const now = Date.now();
  const prev = lastPlayedAt.get(src) ?? 0;
  if (now - prev < minIntervalMs) return;
  lastPlayedAt.set(src, now);

  try {
    let player = playerPool.get(src);
    if (!player) {
      player = audio.createAudioPlayer(src);
      playerPool.set(src, player);
    }
    player.volume = Math.max(0.12, Math.min(1, volume));
    void player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Ignore native audio failure.
  }
}
