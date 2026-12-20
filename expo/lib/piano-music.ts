import type { AudioPlayer } from "expo-audio";

import { audio } from "./audio";

const PIANO_ROOM_TRACK = require("../assets/audio/piano_room.mp3");

let activePlayer: AudioPlayer | null = null;

/** Start looping the Music Room track (safe to call from a user tap). */
export function startPianoMusic(): boolean {
  if (!audio) return false;
  try {
    if (!activePlayer) {
      const player = audio.createAudioPlayer(PIANO_ROOM_TRACK);
      player.loop = true;
      activePlayer = player;
    }
    activePlayer.play();
    return true;
  } catch {
    return false;
  }
}

/** Pause the Music Room track without releasing it. */
export function pausePianoMusic(): void {
  try {
    activePlayer?.pause();
  } catch {
    // Ignore pause errors.
  }
}

/** Stop and release the Music Room audio player when leaving the room. */
export function stopPianoMusic(): void {
  if (!activePlayer) return;
  try {
    activePlayer.pause();
    activePlayer.remove();
  } catch {
    // Ignore cleanup errors.
  }
  activePlayer = null;
}
