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

function resolveAssetUri(asset: unknown): string {
  if (typeof asset === "string") return asset;
  if (typeof asset === "object" && asset !== null) {
    if ("uri" in asset && typeof asset.uri === "string") return asset.uri;
    if ("default" in asset && typeof asset.default === "string") return asset.default;
  }
  return "";
}

let audioCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx && typeof AudioContext !== "undefined") {
    audioCtx = new AudioContext();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq: number, endFreq: number, dur: number, type: OscillatorType = "triangle", gainVal = 0.14, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function playCardSnap(volume = 0.55) {
  const src = resolveAssetUri(CARD_MP3);
  if (!src) return;
  const el = document.createElement("audio");
  el.src = src;
  el.volume = volume;
  void el.play().catch(() => {});
}

/** Distinct juicy audio cues + haptics for every UNO action. */
export function playUnoSound(name: UnoSoundName, soundEnabled: boolean, hapticsEnabled: boolean): void {
  if (hapticsEnabled) {
    if (name === "win" || name === "lastCard") success();
    else if (name === "penalty" || name === "caught" || name === "skip" || name === "wild") impact();
    else tick();
  }
  if (!soundEnabled) return;

  switch (name) {
    case "deal":
      playCardSnap(0.28);
      tone(520, 680, 0.06, "sine", 0.06);
      break;
    case "play":
      playCardSnap(0.5);
      tone(340, 560, 0.08, "triangle", 0.11);
      break;
    case "draw":
      playCardSnap(0.38);
      tone(280, 390, 0.08, "sine", 0.08);
      break;
    case "shuffle":
      for (let i = 0; i < 4; i++) {
        tone(240 + i * 70, 340 + i * 80, 0.05, "triangle", 0.09, i * 0.045);
      }
      break;
    case "skip":
      playCardSnap(0.45);
      tone(720, 210, 0.16, "sawtooth", 0.1);
      break;
    case "reverse":
      playCardSnap(0.45);
      tone(360, 640, 0.1, "sine", 0.11);
      tone(640, 360, 0.11, "sine", 0.11, 0.09);
      break;
    case "penalty":
      playCardSnap(0.55);
      tone(190, 110, 0.16, "sawtooth", 0.13);
      tone(240, 150, 0.16, "triangle", 0.12, 0.08);
      break;
    case "wild":
      playCardSnap(0.5);
      tone(440, 880, 0.18, "sine", 0.12);
      tone(660, 990, 0.18, "triangle", 0.09, 0.06);
      break;
    case "lastCard":
      tone(587, 880, 0.12, "triangle", 0.15);
      tone(880, 1175, 0.18, "sine", 0.16, 0.09);
      break;
    case "caught":
      tone(220, 120, 0.18, "sawtooth", 0.16);
      tone(180, 95, 0.22, "sawtooth", 0.16, 0.12);
      break;
    case "win":
      tone(523, 523, 0.12, "triangle", 0.14, 0);
      tone(659, 659, 0.12, "triangle", 0.14, 0.1);
      tone(784, 784, 0.14, "triangle", 0.15, 0.2);
      tone(1046, 1046, 0.3, "sine", 0.17, 0.3);
      break;
  }
}
