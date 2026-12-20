import { impact, success, tick } from "@/lib/haptics";

import type { TruthDareModeId } from "../config/theme";

/** Native haptics cue for Truth & Dare events. */
export function playModeTransitionAudio(
  mode: TruthDareModeId,
  _soundEnabled: boolean,
  hapticsEnabled: boolean,
  _masterVolume = 0.75,
): void {
  if (!hapticsEnabled) return;
  if (mode === "normal") success();
  else impact();
}

export function playPartyTap(_soundEnabled: boolean, hapticsEnabled: boolean, _masterVolume = 0.75): void {
  if (hapticsEnabled) tick();
}

export function playSpinTick(_soundEnabled: boolean, hapticsEnabled: boolean, _masterVolume = 0.75): void {
  if (hapticsEnabled) tick();
}

export function playCardFlip(
  isDare: boolean,
  _soundEnabled: boolean,
  hapticsEnabled: boolean,
  _masterVolume = 0.75,
): void {
  if (!hapticsEnabled) return;
  if (isDare) impact();
  else tick();
}

export function playCardSuccess(_soundEnabled: boolean, hapticsEnabled: boolean, _masterVolume = 0.75): void {
  if (hapticsEnabled) success();
}

export function playCardSkip(_soundEnabled: boolean, hapticsEnabled: boolean, _masterVolume = 0.75): void {
  if (hapticsEnabled) tick();
}

export function playTimerWarning(_soundEnabled: boolean, hapticsEnabled: boolean, _masterVolume = 0.75): void {
  if (hapticsEnabled) impact();
}

export function playPartyWin(_soundEnabled: boolean, hapticsEnabled: boolean, _masterVolume = 0.75): void {
  if (hapticsEnabled) success();
}

export function setModeAmbientLoop(_mode: TruthDareModeId | null, _enabled: boolean, _masterVolume = 0.75): void {
  // Ambient synthesis loop plays on web builds; native remains quiet & battery-light.
}
