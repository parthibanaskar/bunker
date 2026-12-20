import type { AudioPlayer } from "expo-audio";

import { audio } from "./audio";

const ENTRANCE_CLIP = require("../assets/audio/entrance.mp3");

let activePlayer: AudioPlayer | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;

/** Stop and release any currently playing entrance audio clip. */
export function stopEntranceMusic(): void {
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
  if (activePlayer) {
    try {
      activePlayer.pause();
      activePlayer.remove();
    } catch {
      // Ignore cleanup errors if the player was already torn down.
    }
    activePlayer = null;
  }
}

/** Play the bunker entrance music clip for up to `durationMs` milliseconds (default 15s). */
export function playEntranceMusic(durationMs = 15_000): void {
  if (!audio) return;
  stopEntranceMusic();
  try {
    const player = audio.createAudioPlayer(ENTRANCE_CLIP);
    player.loop = false;
    activePlayer = player;
    player.play();
    stopTimer = setTimeout(() => {
      stopEntranceMusic();
    }, durationMs);
  } catch {
    stopEntranceMusic();
  }
}
