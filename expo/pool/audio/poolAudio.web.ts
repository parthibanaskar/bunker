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

let ctx: AudioContext | null = null;
let ambientTimer: ReturnType<typeof setInterval> | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext;
    if (Ctor) ctx = new Ctor();
  }
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(freq: number, dur: number, vol: number, type: OscillatorType = "sine", endFreq?: number): void {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(Math.max(0.005, Math.min(0.45, vol)), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

/** Synthesizes distinct pool audio cues scaled directly by impact velocity + triggers haptics. */
export function playPoolSfx(
  kind: PoolSfxKind,
  strength: number,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
): void {
  const s = Math.max(0.15, Math.min(1, strength));
  if (hapticsEnabled) {
    if (kind === "win") success();
    else if (kind === "cueStrike" || kind === "pocketDrop" || kind === "foul") impact();
    else if (kind === "tap" || kind === "chalk") tick();
  }
  if (!soundEnabled) return;

  switch (kind) {
    case "cueStrike":
      tone(220 + s * 140, 0.08, 0.28 * s, "triangle", 95);
      break;
    case "ballClick":
      tone(1350 + s * 650, 0.045, 0.24 * s, "triangle", 720);
      break;
    case "railThud":
      tone(135, 0.09, 0.22 * s, "sine", 58);
      break;
    case "pocketDrop":
      tone(185, 0.14, 0.26, "sine", 74);
      setTimeout(() => tone(120, 0.1, 0.16, "triangle", 62), 75);
      break;
    case "rollHum":
      tone(86, 0.08, 0.035 * s, "sine", 78);
      break;
    case "chalk":
      tone(980, 0.05, 0.09, "triangle", 540);
      break;
    case "rack":
      tone(420, 0.06, 0.14, "triangle", 220);
      setTimeout(() => tone(520, 0.06, 0.14, "triangle", 260), 65);
      break;
    case "foul":
      tone(160, 0.22, 0.24, "sawtooth", 96);
      break;
    case "win":
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.24, 0.2, "triangle"), idx * 95);
      });
      break;
    case "lose":
      [330, 277, 220].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.22, 0.18, "sine"), idx * 120);
      });
      break;
    case "tap":
      tone(640, 0.035, 0.09, "sine", 480);
      break;
  }
}

/** Optional soft lounge ambient chord pad while playing. */
export function setPoolAmbient(enabled: boolean): void {
  if (ambientTimer) {
    clearInterval(ambientTimer);
    ambientTimer = null;
  }
  if (!enabled) return;
  const playChord = () => {
    tone(196, 1.8, 0.025, "sine");
    tone(246.9, 1.8, 0.02, "sine");
    tone(293.7, 1.8, 0.02, "sine");
  };
  playChord();
  ambientTimer = setInterval(playChord, 3800);
}
