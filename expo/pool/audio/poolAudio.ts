import { playPooledSfx } from "@/lib/game-sfx";
import { impact, success, tick } from "@/lib/haptics";

export type PoolSfxKind =
  | "cueStrike"
  | "ballClick"
  | "railThud"
  | "pocketDrop"
  | "rollHum"
  | "chalk"
  | "rack"
  | "foul"
  | "win"
  | "lose"
  | "tap";

const STRIKE_WAV: unknown = require("../../assets/games/pool/Strike.wav");
const COLLIDE_WAV: unknown = require("../../assets/games/pool/BallsCollide.wav");
const HOLE_WAV: unknown = require("../../assets/games/pool/Hole.wav");
const SIDE_MP3: unknown = require("../../assets/games/pool/Side.mp3");

function pickAsset(kind: PoolSfxKind): number | string | null {
  let raw: unknown = COLLIDE_WAV;
  if (kind === "cueStrike" || kind === "chalk" || kind === "rack") raw = STRIKE_WAV;
  else if (kind === "pocketDrop" || kind === "win") raw = HOLE_WAV;
  else if (kind === "railThud" || kind === "foul" || kind === "lose") raw = SIDE_MP3;
  return typeof raw === "number" || typeof raw === "string" ? raw : null;
}

export function playPoolSfx(
  kind: PoolSfxKind,
  strength: number,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
): void {
  if (hapticsEnabled) {
    if (kind === "win") success();
    else if (kind === "cueStrike" || kind === "pocketDrop" || kind === "foul") impact();
    else if (kind === "tap" || kind === "chalk") tick();
  }
  if (!soundEnabled || kind === "rollHum") return;
  const src = pickAsset(kind);
  if (src === null) return;
  playPooledSfx(src, strength, 55);
}

export function setPoolAmbient(_enabled: boolean): void {
  // Native lounge synth placeholder.
}
