import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PromptCard } from "../content/engine";
import { DEFAULT_PARTY_SETTINGS, type PartySettings } from "../game_logic/gameState";
import { filterSafeCards } from "../safety/safetyFilter";

const SETTINGS_KEY = "bunker:truth_dare:settings:v1";
const CUSTOM_CARDS_KEY = "bunker:truth_dare:custom_cards:v1";

/** Load locally persisted Truth & Dare settings without requiring an account. */
export async function loadPartySettings(): Promise<PartySettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_PARTY_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_PARTY_SETTINGS;
    const obj: Record<string, unknown> = Object.fromEntries(Object.entries(parsed));
    return {
      ...DEFAULT_PARTY_SETTINGS,
      timerSeconds: typeof obj.timerSeconds === "number" ? obj.timerSeconds : DEFAULT_PARTY_SETTINGS.timerSeconds,
      skipPenaltyPoints:
        typeof obj.skipPenaltyPoints === "number" ? obj.skipPenaltyPoints : DEFAULT_PARTY_SETTINGS.skipPenaltyPoints,
      scoringEnabled:
        typeof obj.scoringEnabled === "boolean" ? obj.scoringEnabled : DEFAULT_PARTY_SETTINGS.scoringEnabled,
      soundEnabled:
        typeof obj.soundEnabled === "boolean" ? obj.soundEnabled : DEFAULT_PARTY_SETTINGS.soundEnabled,
      musicEnabled:
        typeof obj.musicEnabled === "boolean" ? obj.musicEnabled : DEFAULT_PARTY_SETTINGS.musicEnabled,
      hapticsEnabled:
        typeof obj.hapticsEnabled === "boolean" ? obj.hapticsEnabled : DEFAULT_PARTY_SETTINGS.hapticsEnabled,
      masterVolume:
        typeof obj.masterVolume === "number" ? Math.max(0, Math.min(1, obj.masterVolume)) : DEFAULT_PARTY_SETTINGS.masterVolume,
      lang: obj.lang === "hi" || obj.lang === "bn" ? obj.lang : "en",
      allowProps: typeof obj.allowProps === "boolean" ? obj.allowProps : DEFAULT_PARTY_SETTINGS.allowProps,
      aiGeneratorEnabled:
        typeof obj.aiGeneratorEnabled === "boolean" ? obj.aiGeneratorEnabled : DEFAULT_PARTY_SETTINGS.aiGeneratorEnabled,
      aiApiEndpoint: typeof obj.aiApiEndpoint === "string" ? obj.aiApiEndpoint : DEFAULT_PARTY_SETTINGS.aiApiEndpoint,
    };
  } catch {
    return DEFAULT_PARTY_SETTINGS;
  }
}

export async function savePartySettings(settings: PartySettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore local storage errors gracefully.
  }
}

/** Load local custom cards (automatically safety-filtered). Zero answers are ever persisted. */
export async function loadCustomCards(): Promise<PromptCard[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_CARDS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: PromptCard[] = [];
    for (const item of parsed) {
      if (typeof item !== "object" || item === null) continue;
      const r: Record<string, unknown> = Object.fromEntries(Object.entries(item));
      if (
        typeof r.id === "string" &&
        (r.mode === "normal" || r.mode === "flirty" || r.mode === "dark") &&
        (r.type === "truth" || r.type === "dare") &&
        (r.intensity === "mild" || r.intensity === "medium" || r.intensity === "spicy") &&
        typeof r.text === "string"
      ) {
        out.push({
          id: r.id,
          mode: r.mode,
          type: r.type,
          intensity: r.intensity,
          text: r.text,
          tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === "string") : ["custom"],
          requires_players: typeof r.requires_players === "number" ? r.requires_players : 2,
          requires_props: r.requires_props === true,
        });
      }
    }
    return filterSafeCards(out);
  } catch {
    return [];
  }
}

export async function saveCustomCards(cards: readonly PromptCard[]): Promise<void> {
  try {
    const safeOnly = filterSafeCards(cards);
    await AsyncStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(safeOnly));
  } catch {
    // Ignore local storage errors gracefully.
  }
}
