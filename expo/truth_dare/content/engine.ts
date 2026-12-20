import type { TruthDareIntensity, TruthDareModeId } from "../config/theme";
import { filterSafeCards } from "../safety/safetyFilter";
import darkDaresRaw from "./packs/dark-dares.json";
import darkTruthsRaw from "./packs/dark-truths.json";
import flirtyDaresRaw from "./packs/flirty-dares.json";
import flirtyTruthsRaw from "./packs/flirty-truths.json";
import normalDaresRaw from "./packs/normal-dares.json";
import normalTruthsRaw from "./packs/normal-truths.json";
import themedPacksRaw from "./packs/themed-packs.json";

export type PromptCardType = "truth" | "dare";

export type ThemedPackId =
  | "core"
  | "college-life"
  | "road-trip"
  | "late-night"
  | "couples"
  | "friends-reunion"
  | "custom";

export interface PromptCard {
  id: string;
  mode: TruthDareModeId;
  type: PromptCardType;
  intensity: TruthDareIntensity;
  text: string;
  tags: string[];
  requires_players: number;
  requires_props: boolean;
}

export interface PackInfo {
  id: ThemedPackId;
  title: string;
  emoji: string;
  subtitle: string;
}

export const THEMED_PACKS: readonly PackInfo[] = [
  { id: "core", title: "Core Party Deck", emoji: "🔥", subtitle: "450 signature prompts across all modes" },
  { id: "college-life", title: "College Life", emoji: "🎓", subtitle: "Campus crushes, 3 AM snacks & bunked lectures" },
  { id: "road-trip", title: "Road Trip", emoji: "🛣️", subtitle: "Highway aux battles & scenic car confessions" },
  { id: "late-night", title: "Late Night", emoji: "🌙", subtitle: "1:30 AM honesty, soft glow & midnight energy" },
  { id: "couples", title: "Couples", emoji: "💞", subtitle: "Sweet secrets, sparks & inside jokes" },
  { id: "friends-reunion", title: "Friends Reunion", emoji: "🥳", subtitle: "Throwbacks, crew chaos & honest toasts" },
  { id: "custom", title: "Custom Pack", emoji: "✍️", subtitle: "Your group's own safety-checked cards" },
];

const INTENSITY_RANK: Readonly<Record<TruthDareIntensity, number>> = {
  mild: 1,
  medium: 2,
  spicy: 3,
};

function isMode(v: unknown): v is TruthDareModeId {
  return v === "normal" || v === "flirty" || v === "dark";
}

function isCardType(v: unknown): v is PromptCardType {
  return v === "truth" || v === "dare";
}

function isIntensity(v: unknown): v is TruthDareIntensity {
  return v === "mild" || v === "medium" || v === "spicy";
}

function parseCardList(raw: unknown): PromptCard[] {
  if (!Array.isArray(raw)) return [];
  const out: PromptCard[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const rec: Record<string, unknown> = Object.assign({}, item);
    if (
      typeof rec["id"] !== "string" ||
      !isMode(rec["mode"]) ||
      !isCardType(rec["type"]) ||
      !isIntensity(rec["intensity"]) ||
      typeof rec["text"] !== "string"
    ) {
      continue;
    }
    const rawTags = rec["tags"];
    const tags = Array.isArray(rawTags)
      ? rawTags.filter((t): t is string => typeof t === "string")
      : ["core"];
    out.push({
      id: rec["id"],
      mode: rec["mode"],
      type: rec["type"],
      intensity: rec["intensity"],
      text: rec["text"],
      tags,
      requires_players: typeof rec["requires_players"] === "number" ? rec["requires_players"] : 2,
      requires_props: rec["requires_props"] === true,
    });
  }
  return out;
}

const BUILTIN_CARDS: readonly PromptCard[] = filterSafeCards([
  ...parseCardList(normalTruthsRaw),
  ...parseCardList(normalDaresRaw),
  ...parseCardList(flirtyTruthsRaw),
  ...parseCardList(flirtyDaresRaw),
  ...parseCardList(darkTruthsRaw),
  ...parseCardList(darkDaresRaw),
  ...parseCardList(themedPacksRaw),
]);

/** Load all safety-filtered built-in cards combined with optional user custom cards. */
export function loadDeckCards(customCards: readonly PromptCard[] = []): PromptCard[] {
  const safeCustom = filterSafeCards(customCards);
  return [...BUILTIN_CARDS, ...safeCustom];
}

export interface DrawFilterOptions {
  mode: TruthDareModeId;
  maxIntensity: TruthDareIntensity;
  playerCount: number;
  type?: PromptCardType;
  enabledPacks?: readonly ThemedPackId[];
  usedCardIds?: readonly string[];
  allowProps?: boolean;
  specialFilter?: "all" | "group" | "lie-detector";
}

/** Filter cards matching active mode, ceiling intensity, player count, pack selection & special tags. */
export function filterDeckCards(cards: readonly PromptCard[], opts: DrawFilterOptions): PromptCard[] {
  const ceil = INTENSITY_RANK[opts.maxIntensity];
  const packs = opts.enabledPacks && opts.enabledPacks.length > 0 ? new Set(opts.enabledPacks) : null;
  const allowProps = opts.allowProps ?? true;

  return cards.filter((c) => {
    if (c.mode !== opts.mode) return false;
    if (INTENSITY_RANK[c.intensity] > ceil) return false;
    if (c.requires_players > Math.max(2, opts.playerCount)) return false;
    if (opts.type && c.type !== opts.type) return false;
    if (!allowProps && c.requires_props) return false;
    if (opts.specialFilter === "group" && !c.tags.includes("group")) return false;
    if (opts.specialFilter === "lie-detector" && !c.tags.includes("lie-detector")) return false;

    if (packs) {
      const cardPack =
        c.tags.find(
          (t) =>
            t === "core" ||
            t === "college-life" ||
            t === "road-trip" ||
            t === "late-night" ||
            t === "couples" ||
            t === "friends-reunion" ||
            t === "custom",
        ) ?? "core";
      if (!packs.has(cardPack)) return false;
    }

    return true;
  });
}

/** Fill `{player}` and `{next_player}` placeholders with active party participants. */
export function resolveCardPlaceholders(
  rawText: string,
  activePlayerIndex: number,
  playerNames: readonly string[],
  rng: () => number = Math.random,
): string {
  if (playerNames.length === 0) return rawText;
  const nextIndex = (activePlayerIndex + 1) % playerNames.length;
  const nextPlayer = playerNames[nextIndex] ?? playerNames[0] ?? "the next player";

  const otherPlayers = playerNames.filter((_, idx) => idx !== activePlayerIndex);
  const pickPool = otherPlayers.length > 0 ? otherPlayers : playerNames;
  const randIndex = Math.floor(Math.max(0, Math.min(0.9999, rng())) * pickPool.length);
  const chosenPlayer = pickPool[randIndex] ?? nextPlayer;

  return rawText
    .replace(/\{next_player\}/g, nextPlayer)
    .replace(/\{player\}/g, chosenPlayer);
}

/** Draw an unused card without repeats; automatically cycles once pool is exhausted. */
export function drawNonRepeatingCard(
  cards: readonly PromptCard[],
  opts: DrawFilterOptions,
  rng: () => number = Math.random,
): { card: PromptCard | null; poolExhaustedReset: boolean } {
  const matching = filterDeckCards(cards, opts);
  if (matching.length === 0) {
    return { card: null, poolExhaustedReset: false };
  }

  const usedSet = new Set(opts.usedCardIds ?? []);
  const fresh = matching.filter((c) => !usedSet.has(c.id));
  const poolExhaustedReset = fresh.length === 0;
  const candidatePool = poolExhaustedReset ? matching : fresh;
  const idx = Math.floor(Math.max(0, Math.min(0.9999, rng())) * candidatePool.length);
  return {
    card: candidatePool[idx] ?? candidatePool[0] ?? null,
    poolExhaustedReset,
  };
}
