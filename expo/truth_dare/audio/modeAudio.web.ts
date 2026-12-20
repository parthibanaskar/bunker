import { impact, success, tick } from "@/lib/haptics";

import type { TruthDareModeId } from "../config/theme";

let audioCtx: AudioContext | null = null;
let musicInterval: ReturnType<typeof setInterval> | null = null;
let currentLoopStep = 0;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  dur: number,
  vol: number,
  type: OscillatorType,
  endFreq?: number,
  masterVolume = 0.75,
): void {
  const c = ensureCtx();
  if (!c) return;
  const scaled = Math.max(0.002, Math.min(0.45, vol * Math.max(0, Math.min(1, masterVolume))));
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(scaled, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

/** Per-mode transition ritual audio + haptics. */
export function playModeTransitionAudio(
  mode: TruthDareModeId,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
  masterVolume = 0.75,
): void {
  if (hapticsEnabled) {
    if (mode === "normal") success();
    else impact();
  }
  if (!soundEnabled) return;

  if (mode === "normal") {
    [523, 659, 784].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.16, 0.18, "triangle", undefined, masterVolume), idx * 65);
    });
    return;
  }

  if (mode === "flirty") {
    playTone(329.6, 0.38, 0.15, "sine", 440, masterVolume);
    setTimeout(() => playTone(493.8, 0.42, 0.13, "sine", 587.3, masterVolume), 110);
    return;
  }

  playTone(76, 0.18, 0.28, "sine", 44, masterVolume);
  setTimeout(() => playTone(68, 0.26, 0.22, "sine", 38, masterVolume), 205);
}

export function playPartyTap(soundEnabled: boolean, hapticsEnabled: boolean, masterVolume = 0.75): void {
  if (hapticsEnabled) tick();
  if (soundEnabled) playTone(620, 0.04, 0.09, "sine", 460, masterVolume);
}

export function playSpinTick(soundEnabled: boolean, hapticsEnabled: boolean, masterVolume = 0.75): void {
  if (hapticsEnabled) tick();
  if (soundEnabled) playTone(880, 0.025, 0.09, "triangle", 520, masterVolume);
}

export function playCardFlip(
  isDare: boolean,
  soundEnabled: boolean,
  hapticsEnabled: boolean,
  masterVolume = 0.75,
): void {
  if (hapticsEnabled) {
    if (isDare) impact();
    else tick();
  }
  if (!soundEnabled) return;
  if (isDare) {
    playTone(220, 0.18, 0.22, "sawtooth", 440, masterVolume);
  } else {
    playTone(340, 0.14, 0.14, "sine", 260, masterVolume);
  }
}

export function playCardSuccess(soundEnabled: boolean, hapticsEnabled: boolean, masterVolume = 0.75): void {
  if (hapticsEnabled) success();
  if (!soundEnabled) return;
  playTone(523.25, 0.12, 0.16, "triangle", undefined, masterVolume);
  setTimeout(() => playTone(783.99, 0.22, 0.18, "triangle", undefined, masterVolume), 75);
}

export function playCardSkip(soundEnabled: boolean, hapticsEnabled: boolean, masterVolume = 0.75): void {
  if (hapticsEnabled) tick();
  if (!soundEnabled) return;
  playTone(360, 0.14, 0.12, "sine", 220, masterVolume);
}

export function playTimerWarning(soundEnabled: boolean, hapticsEnabled: boolean, masterVolume = 0.75): void {
  if (hapticsEnabled) impact();
  if (!soundEnabled) return;
  playTone(95, 0.11, 0.24, "sine", 54, masterVolume);
}

export function playPartyWin(soundEnabled: boolean, hapticsEnabled: boolean, masterVolume = 0.75): void {
  if (hapticsEnabled) success();
  if (!soundEnabled) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    setTimeout(() => playTone(freq, 0.28, 0.18, "triangle", undefined, masterVolume), idx * 95);
  });
}

const LOOP_CHORDS: Readonly<Record<TruthDareModeId, readonly number[]>> = {
  normal: [261.6, 329.6, 392.0, 523.2],
  flirty: [220.0, 277.2, 329.6, 415.3],
  dark: [110.0, 130.8, 164.8, 146.8],
};

/** Start or update a soft per-mode procedural ambient synth music loop on Web. */
export function setModeAmbientLoop(
  mode: TruthDareModeId | null,
  enabled: boolean,
  masterVolume = 0.75,
): void {
  if (musicInterval) {
    clearInterval(musicInterval);
    musicInterval = null;
  }
  if (!enabled || !mode || typeof window === "undefined") return;

  const notes = LOOP_CHORDS[mode];
  const intervalMs = mode === "normal" ? 650 : mode === "flirty" ? 950 : 1200;
  musicInterval = setInterval(() => {
    const freq = notes[currentLoopStep % notes.length] ?? 220;
    currentLoopStep += 1;
    playTone(freq, mode === "dark" ? 0.9 : 0.55, 0.055, "sine", undefined, masterVolume);
  }, intervalMs);
}
