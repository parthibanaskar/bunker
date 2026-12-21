export interface MoodTagInfo {
  id: string;
  emoji: string;
  label: string;
  color: string;
}

export const MOOD_TAGS: readonly MoodTagInfo[] = [
  { id: "happy", emoji: "😄", label: "Happy", color: "#fbbf24" },
  { id: "warm", emoji: "🥰", label: "Loved", color: "#fb7185" },
  { id: "calm", emoji: "😌", label: "Calm", color: "#2dd4bf" },
  { id: "missing", emoji: "🥺", label: "Missing You", color: "#a78bfa" },
  { id: "grateful", emoji: "🤍", label: "Grateful", color: "#f472b6" },
  { id: "dreamy", emoji: "🤩", label: "Excited", color: "#818cf8" },
  { id: "playful", emoji: "😜", label: "Playful", color: "#34d399" },
  { id: "rainy", emoji: "😔", label: "Down / Sad", color: "#60a5fa" },
  { id: "tired", emoji: "😴", label: "Tired", color: "#94a3b8" },
  { id: "stressed", emoji: "😤", label: "Stressed", color: "#f97316" },
];

export const MOOD_MAP: Readonly<Record<string, MoodTagInfo>> = Object.fromEntries(
  MOOD_TAGS.map((m) => [m.id, m]),
);

export const TILE_ACCENTS: readonly string[] = [
  "#a78bfa",
  "#2dd4bf",
  "#fb7185",
  "#fbbf24",
  "#818cf8",
  "#34d399",
];

export const TILE_KIND_OPTIONS: readonly {
  id: "quote" | "memory" | "date" | "song" | "swatch" | "photo";
  label: string;
  emoji: string;
}[] = [
  { id: "quote", label: "Quote", emoji: "💬" },
  { id: "memory", label: "Memory", emoji: "Polaroid".startsWith("P") ? "📸" : "✨" },
  { id: "date", label: "Date Idea", emoji: "🎟️" },
  { id: "song", label: "Lyric / Song", emoji: "🎵" },
  { id: "swatch", label: "Vibe Swatch", emoji: "🎨" },
  { id: "photo", label: "Photo", emoji: "🖼️" },
];

export const JOURNAL_SPARKS: readonly string[] = [
  "Right now my head feels like...",
  "One little detail I want to remember about today:",
  "A gentle note to future us:",
  "Something I was grateful for today, even if it was small:",
  "What I wish I could say out loud tonight:",
  "Three things that brought a tiny bit of peace today:",
];

export function moodInfo(id: string): MoodTagInfo {
  return MOOD_MAP[id] ?? MOOD_TAGS[0]!;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function capsuleCountdown(opensAtIso: string, nowMs: number): { isOpen: boolean; label: string } {
  const openMs = new Date(opensAtIso).getTime();
  const remainingMs = Math.max(0, openMs - nowMs);
  if (remainingMs <= 0) {
    return { isOpen: true, label: "Unlocked" };
  }
  const mins = Math.ceil(remainingMs / 60_000);
  if (mins < 60) {
    return { isOpen: false, label: `Opens in ${mins}m` };
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const remMins = mins % 60;
    return { isOpen: false, label: remMins > 0 ? `Opens in ${hours}h ${remMins}m` : `Opens in ${hours}h` };
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return {
    isOpen: false,
    label: remHours > 0 ? `Opens in ${days}d ${remHours}h` : `Opens in ${days}d`,
  };
}

const MILESTONE_DAYS = [7, 14, 30, 50, 100, 180, 365, 500, 730, 1000, 1500, 2000] as const;

export function milestoneInfo(createdAtIso: string, nowMs: number): {
  daysTogether: number;
  nextMilestoneDays: number;
  daysLeft: number;
  progress: number;
} {
  const startMs = new Date(createdAtIso).getTime();
  const daysTogether = Math.max(0, Math.floor((nowMs - startMs) / 86_400_000));
  const nextMilestoneDays =
    MILESTONE_DAYS.find((d) => d > daysTogether) ?? Math.ceil((daysTogether + 1) / 365) * 365;
  const prevIndex = MILESTONE_DAYS.findIndex((d) => d === nextMilestoneDays) - 1;
  const prevMilestone = prevIndex >= 0 ? MILESTONE_DAYS[prevIndex]! : 0;
  const span = Math.max(1, nextMilestoneDays - prevMilestone);
  const progress = Math.max(0.05, Math.min(1, (daysTogether - prevMilestone) / span));
  return {
    daysTogether,
    nextMilestoneDays,
    daysLeft: Math.max(0, nextMilestoneDays - daysTogether),
    progress,
  };
}
