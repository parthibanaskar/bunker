import { z } from "zod/v4";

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

export const PRIVATE_MOOD_PREFIX = "p:";
export const VIBE_MOOD_TAG = "mb:vibe";
export const TILE_MOOD_TAG = "mb:tile";

export const TileKindSchema = z.enum(["quote", "memory", "date", "song", "swatch", "photo"]);
export type TileKind = z.infer<typeof TileKindSchema>;

export const VibePayloadSchema = z.object({
  v: z.literal(1),
  mood: z.string().min(1).max(20),
  energy: z.number().int().min(1).max(5),
  note: z.string().max(180),
});
export type VibePayload = z.infer<typeof VibePayloadSchema>;

export const TilePayloadSchema = z.object({
  v: z.literal(1),
  kind: TileKindSchema,
  title: z.string().min(1).max(60),
  text: z.string().max(500),
  accent: z.string().min(4).max(24),
  emoji: z.string().min(1).max(16),
  photoPath: z.string().max(240).optional(),
});
export type TilePayload = z.infer<typeof TilePayloadSchema>;

export interface RawJournalRow {
  id: string;
  author_id: string;
  body: string;
  mood: string;
  created_at: string;
}

export interface DiaryEntryItem {
  id: string;
  body: string;
  mood: string;
  mine: boolean;
  createdAt: string;
}

export interface MoodVibeView {
  mood: string;
  energy: number;
  note: string;
  updatedAt: string;
}

export interface MoodTileView {
  id: string;
  kind: TileKind;
  title: string;
  text: string;
  accent: string;
  emoji: string;
  photoPath: string | null;
  mine: boolean;
  createdAt: string;
}

export interface MoodStat {
  mood: string;
  count: number;
}

export const DAILY_PROMPTS: readonly string[] = [
  "What small moment with each other made you smile this week?",
  "If we teleported anywhere tonight for two hours, where are we going?",
  "What song immediately reminds you of us right now?",
  "What is one tiny habit of theirs that you secretly adore?",
  "Describe our ideal slow Sunday morning from start to finish.",
  "What memory from when we first got close still replays in your head?",
  "What is one thing you want to cheer them on for this month?",
  "Pick a movie or show scene that feels most like our energy.",
  "What snack or drink should we make together on our next cozy night in?",
  "What unspoken thank-you do you owe each other today?",
  "What future milestone together are you looking forward to most?",
  "Which photo of us (or moment without a photo) would you frame first?",
  "If today were a weather forecast for your headspace, what is it?",
  "What is something new you would love for both of us to learn together?",
  "What did you notice about them lately that made you proud?",
  "What inside joke will still make us laugh ten years from now?",
  "Write a three-word soundtrack title for how our life feels lately.",
  "What comfort food heals every bad day for you right now?",
  "When did you last feel completely understood by them?",
  "Plan a zero-budget date night we could do tonight from our rooms.",
  "What color feels like our week together, and why?",
  "What compliment have you been meaning to give them?",
  "If we buried a box today to open in 2030, what one item goes in?",
  "What late-night conversation did we have that you still think about?",
  "What playlist vibe do we need for our next late drive or walk?",
  "Share one worry you'd like them to help carry this week.",
  "What ritual between us do you never want us to outgrow?",
  "Where on earth do you want to watch a sunrise together?",
  "What made today feel a tiny bit lighter than yesterday?",
  "If you could replay any ordinary afternoon we shared, which one?",
];

export const JOURNAL_SPARKS: readonly string[] = [
  "Right now my head feels like...",
  "One little detail I want to remember about today:",
  "A gentle note to future me (or future us):",
  "Something I was grateful for today, even if it was small:",
  "What I wish I could say out loud tonight:",
  "Three things that brought a tiny bit of peace today:",
];

export function isPrivateMood(mood: string): boolean {
  return mood.startsWith(PRIVATE_MOOD_PREFIX);
}

export function encodePrivateMood(moodId: string): string {
  const clean = moodId.trim().slice(0, 15) || "calm";
  return `${PRIVATE_MOOD_PREFIX}${clean}`;
}

export function stripPrivateMood(mood: string): string {
  return isPrivateMood(mood) ? mood.slice(PRIVATE_MOOD_PREFIX.length) || "calm" : mood;
}

export function encodeVibePayload(vibe: Omit<VibePayload, "v">): string {
  return JSON.stringify({
    v: 1,
    mood: vibe.mood.trim().slice(0, 20) || "warm",
    energy: Math.max(1, Math.min(5, Math.round(vibe.energy))),
    note: vibe.note.trim().slice(0, 180),
  });
}

export function parseVibePayload(raw: string): Omit<VibePayload, "v"> | null {
  try {
    const parsed = VibePayloadSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return { mood: parsed.data.mood, energy: parsed.data.energy, note: parsed.data.note };
  } catch {
    return null;
  }
}

export function encodeTilePayload(tile: Omit<TilePayload, "v">): string {
  return JSON.stringify({
    v: 1,
    kind: tile.kind,
    title: tile.title.trim().slice(0, 60) || "Pinned vibe",
    text: tile.text.trim().slice(0, 500),
    accent: tile.accent,
    emoji: tile.emoji.trim().slice(0, 16) || "✨",
    ...(tile.photoPath ? { photoPath: tile.photoPath.slice(0, 240) } : {}),
  });
}

export function parseTilePayload(raw: string): Omit<TilePayload, "v"> | null {
  try {
    const parsed = TilePayloadSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return {
      kind: parsed.data.kind,
      title: parsed.data.title,
      text: parsed.data.text,
      accent: parsed.data.accent,
      emoji: parsed.data.emoji,
      photoPath: parsed.data.photoPath,
    };
  } catch {
    return null;
  }
}

/** Formats YYYY-MM-DD shifted by the client's timezone offset in minutes so day boundaries feel local. */
export function localDayKey(nowMs: number = Date.now(), tzMinutes: number = 0): string {
  const clampedTz = Math.max(-840, Math.min(840, Math.round(tzMinutes)));
  const shifted = new Date(nowMs + clampedTz * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDailyPrompt(dayKey: string): string {
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) {
    hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  return DAILY_PROMPTS[hash % DAILY_PROMPTS.length] ?? DAILY_PROMPTS[0]!;
}

/** Classifies `journal_entries` rows into shared journal, strict-private diary, live vibes, mood tiles, and stats. */
export function classifyJournalRows(
  rows: readonly RawJournalRow[],
  viewerId: string,
): {
  journal: DiaryEntryItem[];
  privateDiary: DiaryEntryItem[];
  myVibe: MoodVibeView | null;
  partnerVibe: MoodVibeView | null;
  tiles: MoodTileView[];
  moodStats: MoodStat[];
} {
  const sorted = rows.toSorted((a, b) =>
    a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : a.id < b.id ? 1 : -1,
  );

  const journal: DiaryEntryItem[] = [];
  const privateDiary: DiaryEntryItem[] = [];
  const tiles: MoodTileView[] = [];
  let myVibe: MoodVibeView | null = null;
  let partnerVibe: MoodVibeView | null = null;
  const moodCounts = new Map<string, number>();

  for (const row of sorted) {
    const mine = row.author_id === viewerId;
    const createdAt = new Date(row.created_at).toISOString();

    if (row.mood === VIBE_MOOD_TAG) {
      const vibe = parseVibePayload(row.body);
      if (!vibe) continue;
      if (mine && !myVibe) {
        myVibe = { ...vibe, updatedAt: createdAt };
      } else if (!mine && !partnerVibe) {
        partnerVibe = { ...vibe, updatedAt: createdAt };
      }
      continue;
    }

    if (row.mood === TILE_MOOD_TAG) {
      const tile = parseTilePayload(row.body);
      if (!tile) continue;
      tiles.push({
        id: row.id,
        kind: tile.kind,
        title: tile.title,
        text: tile.text,
        accent: tile.accent,
        emoji: tile.emoji,
        photoPath: tile.photoPath ?? null,
        mine,
        createdAt,
      });
      continue;
    }

    if (isPrivateMood(row.mood)) {
      if (!mine) continue;
      const cleanMood = stripPrivateMood(row.mood);
      privateDiary.push({ id: row.id, body: row.body, mood: cleanMood, mine: true, createdAt });
      moodCounts.set(cleanMood, (moodCounts.get(cleanMood) ?? 0) + 1);
      continue;
    }

    const moodKey = row.mood || "warm";
    journal.push({ id: row.id, body: row.body, mood: moodKey, mine, createdAt });
    moodCounts.set(moodKey, (moodCounts.get(moodKey) ?? 0) + 1);
  }

  const moodStats = [...moodCounts.entries()]
    .map(([mood, count]) => ({ mood, count }))
    .toSorted((a, b) => b.count - a.count);

  return { journal, privateDiary, myVibe, partnerVibe, tiles, moodStats };
}

export function capsuleStatus(opensAtIso: string, nowMs: number = Date.now()): {
  isOpen: boolean;
  remainingMs: number;
  label: string;
} {
  const openMs = new Date(opensAtIso).getTime();
  const remainingMs = Math.max(0, openMs - nowMs);
  if (remainingMs <= 0) {
    return { isOpen: true, remainingMs: 0, label: "Unlocked" };
  }
  const mins = Math.ceil(remainingMs / 60_000);
  if (mins < 60) {
    return { isOpen: false, remainingMs, label: `Opens in ${mins}m` };
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const remMins = mins % 60;
    return { isOpen: false, remainingMs, label: remMins > 0 ? `Opens in ${hours}h ${remMins}m` : `Opens in ${hours}h` };
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return {
    isOpen: false,
    remainingMs,
    label: remHours > 0 ? `Opens in ${days}d ${remHours}h` : `Opens in ${days}d`,
  };
}

const MILESTONE_DAYS = [7, 14, 30, 50, 100, 180, 365, 500, 730, 1000, 1500, 2000] as const;

export function milestoneProgress(createdAtIso: string, nowMs: number = Date.now()): {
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
  const progress = Math.max(0.04, Math.min(1, (daysTogether - prevMilestone) / span));
  return {
    daysTogether,
    nextMilestoneDays,
    daysLeft: Math.max(0, nextMilestoneDays - daysTogether),
    progress,
  };
}
