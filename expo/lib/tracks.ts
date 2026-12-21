export const tracks = [
  { id: "afterglow", title: "Afterglow", mood: "Late-night lofi", durationMs: 30640, cover: require("../assets/covers/afterglow.jpg"), audio: require("../assets/audio/afterglow.mp3") },
  { id: "neon_drive", title: "Neon Drive", mood: "Slow synthwave", durationMs: 29440, cover: require("../assets/covers/neon_drive.jpg"), audio: require("../assets/audio/neon_drive.mp3") },
  { id: "pillow_fort", title: "Pillow Fort", mood: "Sleepy piano", durationMs: 30770, cover: require("../assets/covers/pillow_fort.jpg"), audio: require("../assets/audio/pillow_fort.mp3") },
  { id: "two_player", title: "Two Player", mood: "Bouncy bedroom pop", durationMs: 29800, cover: require("../assets/covers/two_player.jpg"), audio: require("../assets/audio/two_player.mp3") },
] as const;

export type Track = (typeof tracks)[number];

export function trackById(id: string): Track {
  return tracks.find((t) => t.id === id) ?? tracks[0];
}

export const ambientSounds = [
  { id: "rain", title: "Rain", vibe: "Soft drizzle", emoji: "🌧️", sf: "cloud.rain", android: "rainy", audio: require("../assets/audio/rain.mp3") },
  { id: "fire", title: "Fireplace", vibe: "Warm crackle", emoji: "🔥", sf: "waveform", android: "graphic_eq", audio: require("../assets/audio/fire.mp3") },
  { id: "waves", title: "Ocean", vibe: "Calm tide", emoji: "🌊", sf: "water.waves", android: "waves", audio: require("../assets/audio/waves.mp3") },
  { id: "thunder", title: "Thunder", vibe: "Distant storm", emoji: "⛈️", sf: "cloud.bolt", android: "thunderstorm", audio: require("../assets/audio/thunder.wav") },
  { id: "cafe", title: "Café", vibe: "Coffee shop hum", emoji: "☕", sf: "cup.and.saucer", android: "local_cafe", audio: require("../assets/audio/cafe.wav") },
  { id: "brown_noise", title: "Brown Noise", vibe: "Deep focus", emoji: "🤎", sf: "waveform", android: "graphic_eq", audio: require("../assets/audio/brown_noise.wav") },
  { id: "pink_noise", title: "Pink Noise", vibe: "Soft balance", emoji: "🩷", sf: "waveform", android: "graphic_eq", audio: require("../assets/audio/pink_noise.wav") },
  { id: "keyboard", title: "Keyboard", vibe: "Gentle typing", emoji: "⌨️", sf: "keyboard", android: "keyboard", audio: require("../assets/audio/keyboard.wav") },
] as const;

export const AMBIENT_LEVELS: readonly number[] = [0, 0.34, 0.67, 1];

// Where a looping track is right now, given what the bunker last agreed on and how long ago that was.
export function livePositionMs(state: { isPlaying: boolean; positionMs: number; updatedAtMs: number }, nowMs: number, durationMs: number): number {
  const raw = state.isPlaying ? state.positionMs + Math.max(0, nowMs - state.updatedAtMs) : state.positionMs;
  return durationMs > 0 ? raw % durationMs : raw;
}
