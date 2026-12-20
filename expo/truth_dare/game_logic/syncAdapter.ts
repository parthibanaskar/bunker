import type { GetTruthDareSyncOutput } from "@/lib/api.gen";

import type { TruthDareIntensity, TruthDareModeId } from "../config/theme";
import type { PromptCard, PromptCardType, ThemedPackId } from "../content/engine";
import {
  createPartyPlayer,
  type ActiveTurnState,
  type PartyPlayer,
  type PartySessionState,
} from "./gameState";

function safeMode(v: unknown): TruthDareModeId {
  return v === "flirty" || v === "dark" ? v : "normal";
}

function safeIntensity(v: unknown): TruthDareIntensity {
  return v === "mild" || v === "spicy" ? v : "medium";
}

function safeCardType(v: unknown): PromptCardType {
  return v === "dare" ? "dare" : "truth";
}

const VALID_PACK_IDS: readonly ThemedPackId[] = [
  "core",
  "college-life",
  "road-trip",
  "late-night",
  "couples",
  "friends-reunion",
  "custom",
];

function isPackId(v: string): v is ThemedPackId {
  return VALID_PACK_IDS.some((id) => id === v);
}

/** Convert server Bunker sync state into local UI PartySessionState with zero type casts. */
export function buildSyncedSession(view: GetTruthDareSyncOutput): {
  session: PartySessionState;
  mode: TruthDareModeId;
  intensity: TruthDareIntensity;
  ageConfirmed: boolean;
  enabledPacks: ThemedPackId[];
  customCards: PromptCard[];
  spotlightIndex: number | null;
  phase: "table" | "card" | "results";
} {
  const st = view.state;
  const hostId = st.hostUserId;
  const partnerId = st.partnerUserId ?? view.partnerUserId;

  const myIsHost = view.myUserId === hostId;
  const hostName = myIsHost ? view.myName : view.partnerName;
  const partnerName = myIsHost ? view.partnerName : view.myName;

  const ids: string[] = partnerId && partnerId !== hostId ? [hostId, partnerId] : [hostId];
  const players: PartyPlayer[] = ids.map((uid, idx) => {
    const rawName = uid === hostId ? hostName : partnerName;
    const base = createPartyPlayer(idx, rawName, idx === 0 ? "💖" : "✨");
    return {
      ...base,
      id: uid,
      score: st.scores[uid] ?? 0,
      streak: st.streaks[uid] ?? 0,
      bestStreak: st.streaks[uid] ?? 0,
      completedTruths: st.truthsDone[uid] ?? 0,
      completedDares: st.daresDone[uid] ?? 0,
      skippedCount: st.skips[uid] ?? 0,
      doubleDaresLeft: st.doubleDaresLeft[uid] ?? 2,
      lieGuessesCorrect: st.lieGuessesCorrect[uid] ?? 0,
      crowdVotes: st.crowdVotes[uid] ?? 0,
    };
  });

  const spotlightIndex = st.spotlightUserId
    ? Math.max(0, ids.indexOf(st.spotlightUserId))
    : null;

  let activeTurn: ActiveTurnState | null = null;
  if (st.turn) {
    const t = st.turn;
    const pIdx = Math.max(0, ids.indexOf(t.playerId));
    const card: PromptCard = {
      id: t.card.id,
      mode: safeMode(t.card.mode),
      type: safeCardType(t.card.type),
      intensity: safeIntensity(t.card.intensity),
      text: t.card.text,
      tags: t.card.tags,
      requires_players: t.card.requires_players,
      requires_props: t.card.requires_props,
    };
    const challenger = t.doubleDareChallengerId
      ? players.find((p) => p.id === t.doubleDareChallengerId)?.name ?? null
      : null;

    const cleanLieGuesses: Record<string, "truth" | "lie"> = {};
    for (const [k, v] of Object.entries(t.lieGuesses)) {
      if (v === "truth" || v === "lie") cleanLieGuesses[k] = v;
    }
    const cleanGroupVotes: Record<string, string> = {};
    for (const [k, v] of Object.entries(t.groupVotes)) {
      if (typeof v === "string") cleanGroupVotes[k] = v;
    }

    const chosenType: PromptCardType | "mystery" =
      t.chosenType === "mystery" ? "mystery" : safeCardType(t.chosenType);

    activeTurn = {
      playerIndex: pIdx,
      chosenType,
      revealedType: safeCardType(t.revealedType),
      isMystery: t.isMystery,
      card,
      resolvedText: t.resolvedText,
      doubleDareChallengerName: challenger,
      doubleDareTwist: t.doubleDareTwist,
      lieDetectorStep:
        t.lieDetectorStep === "guessing" || t.lieDetectorStep === "revealed"
          ? t.lieDetectorStep
          : "idle",
      lieGuesses: cleanLieGuesses,
      groupVotes: cleanGroupVotes,
      groupVoteWinnerId: t.groupVoteWinnerId,
    };
  }

  const customCards: PromptCard[] = st.customCards.map((c) => ({
    id: c.id,
    mode: safeMode(c.mode),
    type: safeCardType(c.type),
    intensity: safeIntensity(c.intensity),
    text: c.text,
    tags: c.tags,
    requires_players: c.requires_players,
    requires_props: c.requires_props,
  }));

  const enabledPacks = st.enabledPacks.filter(isPackId);
  const resolvedPacks: ThemedPackId[] =
    enabledPacks.length > 0
      ? enabledPacks
      : ["core", "college-life", "road-trip", "late-night", "couples", "friends-reunion", "custom"];

  const recentIdxs = st.recentPlayerIds
    .map((id) => ids.indexOf(id))
    .filter((idx) => idx >= 0);

  return {
    mode: safeMode(st.mode),
    intensity: safeIntensity(st.intensity),
    ageConfirmed: st.ageConfirmed,
    enabledPacks: resolvedPacks,
    customCards,
    spotlightIndex,
    phase: st.phase === "card" || st.phase === "results" ? st.phase : "table",
    session: {
      mode: safeMode(st.mode),
      intensity: safeIntensity(st.intensity),
      ageConfirmed: st.ageConfirmed,
      totalRounds: st.totalRounds,
      currentRound: st.round,
      turnsInCurrentRound: st.turnsInRound,
      players,
      recentPlayerHistory: recentIdxs,
      usedCardIds: st.usedCardIds,
      activeTurn,
      bestMomentText: st.bestMomentText,
      completedCardsTotal:
        Object.values(st.truthsDone).reduce<number>((a, b) => a + (b ?? 0), 0) +
        Object.values(st.daresDone).reduce<number>((a, b) => a + (b ?? 0), 0),
      skipsTotal: Object.values(st.skips).reduce<number>((a, b) => a + (b ?? 0), 0),
      customFunniestPlayerId: st.funniestPlayerId,
      finished: st.finished,
    },
  };
}
