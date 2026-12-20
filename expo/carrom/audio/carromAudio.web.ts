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
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(Math.max(0.004, Math.min(0.45, vol)), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

/** Synthesizes wooden disc clicks, frame thuds, Queen chimes & ambient calm music + haptics. */
export function playCarromSfx(
  kind: CarromSfxKind,
  strength: number,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
): void {
  const s = Math.max(0.15, Math.min(1, strength));
  if (hapticsEnabled) {
    if (kind === "win" || kind === "queenChime") success();
    else if (kind === "flick" || kind === "pocketDrop" || kind === "foul") impact();
    else if (kind === "tap") tick();
  }
  if (!soundEnabled) return;

  switch (kind) {
    case "flick":
      tone(340 + s * 160, 0.075, 0.25 * s, "triangle", 110);
      break;
    case "discClick":
      tone(1120 + s * 540, 0.042, 0.22 * s, "triangle", 640);
      break;
    case "wallThud":
      tone(160, 0.08, 0.2 * s, "sine", 70);
      break;
    case "pocketDrop":
      tone(220, 0.12, 0.24, "sine", 82);
      break;
    case "queenChime":
      [660, 880, 1175].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.2, 0.18, "triangle"), idx * 65);
      });
      break;
    case "foul":
      tone(150, 0.22, 0.24, "sawtooth", 88);
      break;
    case "win":
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.24, 0.2, "triangle"), idx * 95);
      });
      break;
    case "lose":
      [330, 277, 220].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.2, 0.16, "sine"), idx * 120);
      });
      break;
    case "tap":
      tone(580, 0.03, 0.08, "sine", 420);
      break;
  }
}

export function setCarromAmbient(enabled: boolean): void {
  if (ambientTimer) {
    clearInterval(ambientTimer);
    ambientTimer = null;
  }
  if (!enabled) return;
  const chime = () => {
    tone(220, 1.9, 0.022, "sine");
    tone(277.2, 1.9, 0.018, "sine");
    tone(329.6, 1.9, 0.018, "sine");
  };
  chime();
  ambientTimer = setInterval(chime, 4200);
}
