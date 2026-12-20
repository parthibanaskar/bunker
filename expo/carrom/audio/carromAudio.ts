import { audio } from "@/lib/audio";
import { impact, success, tick } from "@/lib/haptics";

export type CarromSfxKind =
  | "flick"
  | "discClick"
  | "wallThud"
  | "pocketDrop"
  | "queenChime"
  | "foul"
  | "win"
  | "lose"
  | "tap";

const STRIKE_WAV: unknown = require("../../assets/games/pool/Strike.wav");
const COLLIDE_WAV: unknown = require("../../assets/games/pool/BallsCollide.wav");
const HOLE_WAV: unknown = require("../../assets/games/pool/Hole.wav");
const SIDE_MP3: unknown = require("../../assets/games/pool/Side.mp3");

function assetFor(kind: CarromSfxKind): number | string | null {
  let raw: unknown = COLLIDE_WAV;
  if (kind === "flick") raw = STRIKE_WAV;
  else if (kind === "pocketDrop" || kind === "queenChime" || kind === "win") raw = HOLE_WAV;
  else if (kind === "wallThud" || kind === "foul" || kind === "lose") raw = SIDE_MP3;
  return typeof raw === "number" || typeof raw === "string" ? raw : null;
}

export function playCarromSfx(
  kind: CarromSfxKind,
  strength: number,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
): void {
  if (hapticsEnabled) {
    if (kind === "win" || kind === "queenChime") success();
    else if (kind === "flick" || kind === "pocketDrop" || kind === "foul") impact();
    else if (kind === "tap") tick();
  }
  if (!soundEnabled || !audio) return;
  const src = assetFor(kind);
  if (src === null) return;
  try {
    const p = audio.createAudioPlayer(src);
    p.volume = Math.max(0.14, Math.min(1, strength));
    p.play();
  } catch {
    // Ignore native audio failure.
  }
}

export function setCarromAmbient(_enabled: boolean): void {
  // Native calm music placeholder.
}
