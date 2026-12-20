import { audio } from "@/lib/audio";
import { impact, success, tick } from "@/lib/haptics";

export type UnoSoundName =
  | "deal"
  | "play"
  | "draw"
  | "shuffle"
  | "skip"
  | "reverse"
  | "penalty"
  | "wild"
  | "lastCard"
  | "caught"
  | "win";

const CARD_MP3: unknown = require("../assets/games/sfx/card.mp3");

/** Native SFX + haptics dispatcher. */
export function playUnoSound(name: UnoSoundName, soundEnabled: boolean, hapticsEnabled: boolean): void {
  if (hapticsEnabled) {
    if (name === "win" || name === "lastCard") success();
    else if (name === "penalty" || name === "caught" || name === "skip" || name === "wild") impact();
    else tick();
  }
  if (!soundEnabled || !audio) return;
  try {
    if (typeof CARD_MP3 === "number" || typeof CARD_MP3 === "string") {
      const p = audio.createAudioPlayer(CARD_MP3);
      p.play();
    }
  } catch {
    // Ignore playback errors.
  }
}
