import type { PartyLang } from "../config/i18n";
import type { TruthDareIntensity, TruthDareModeId } from "../config/theme";
import type { PromptCard, PromptCardType, ThemedPackId } from "../content/engine";

export interface PartyPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  score: number;
  streak: number;
  bestStreak: number;
  completedTruths: number;
  completedDares: number;
  skippedCount: number;
  doubleDaresLeft: number;
  lieGuessesCorrect: number;
  crowdVotes: number;
}

export interface PartySettings {
  timerSeconds: number;
  skipPenaltyPoints: number;
  scoringEnabled: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  masterVolume: number;
  lang: PartyLang;
  allowProps: boolean;
  enabledPacks: ThemedPackId[];
  aiGeneratorEnabled: boolean;
  aiApiEndpoint: string;
}

export const DEFAULT_PARTY_SETTINGS: PartySettings = {
  timerSeconds: 60,
  skipPenaltyPoints: 0,
  scoringEnabled: true,
  soundEnabled: true,
  musicEnabled: false,
  hapticsEnabled: true,
  masterVolume: 0.75,
  lang: "en",
  allowProps: true,
  enabledPacks: ["core", "college-life", "road-trip", "late-night", "couples", "friends-reunion", "custom"],
  aiGeneratorEnabled: false,
  aiApiEndpoint: "",
};

export interface ActiveTurnState {
  playerIndex: number;
  chosenType: PromptCardType | "mystery" | null;
  revealedType: PromptCardType | null;
  isMystery: boolean;
  card: PromptCard | null;
  resolvedText: string;
  doubleDareChallengerName: string | null;
  doubleDareTwist: string | null;
  lieDetectorStep: "idle" | "guessing" | "revealed";
  lieGuesses: Record<string, "truth" | "lie">;
  groupVotes: Record<string, string>;
  groupVoteWinnerId: string | null;
}

export interface PartySessionState {
  mode: TruthDareModeId;
  intensity: TruthDareIntensity;
  ageConfirmed: boolean;
  totalRounds: number | null;
  currentRound: number;
  turnsInCurrentRound: number;
  players: PartyPlayer[];
  recentPlayerHistory: number[];
  usedCardIds: string[];
  activeTurn: ActiveTurnState | null;
  bestMomentText: string;
  completedCardsTotal: number;
  skipsTotal: number;
  customFunniestPlayerId: string | null;
  finished: boolean;
}

export const PLAYER_AVATARS: readonly string[] = [
  "🦊", "🐼", "🦁", "🦄", "🐙", "🐸", "🦋", "🐉", "🪩", "⚡", "🌙", "🔥",
];

export const PLAYER_COLORS: readonly string[] = [
  "#FFC93C", "#FF5C8A", "#3DA5FF", "#2ED47A", "#A78BFA", "#FF8A4C",
  "#2DD4BF", "#F472B6", "#60A5FA", "#FBBF24", "#FB7185", "#34D399",
];

/** Create an initial party player with fair Double Dare tokens & clean stats. */
export function createPartyPlayer(
  index: number,
  name: string,
  avatar?: string,
  color?: string,
): PartyPlayer {
  const safeName = name.trim() || `Player ${index + 1}`;
  return {
    id: `p-${index + 1}-${safeName.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
    name: safeName,
    avatar: avatar ?? PLAYER_AVATARS[index % PLAYER_AVATARS.length] ?? "✨",
    color: color ?? PLAYER_COLORS[index % PLAYER_COLORS.length] ?? "#FFC93C",
    score: 0,
    streak: 0,
    bestStreak: 0,
    completedTruths: 0,
    completedDares: 0,
    skippedCount: 0,
    doubleDaresLeft: 2,
    lieGuessesCorrect: 0,
    crowdVotes: 0,
  };
}

/**
 * Smart spinner picking: guarantees the same player is never chosen more than
 * twice consecutively and gently favors players with fewer total turns so play stays even.
 */
export function pickNextPlayerIndex(
  playerCount: number,
  recentHistory: readonly number[],
  players?: readonly PartyPlayer[],
  rng: () => number = Math.random,
): number {
  if (playerCount <= 1) return 0;

  const len = recentHistory.length;
  const blockedTwiceInRow =
    len >= 2 && recentHistory[len - 1] === recentHistory[len - 2] ? recentHistory[len - 1] : null;

  let candidates = Array.from({ length: playerCount }, (_, idx) => idx).filter(
    (idx) => idx !== blockedTwiceInRow,
  );
  if (candidates.length === 0) {
    candidates = Array.from({ length: playerCount }, (_, idx) => idx);
  }

  // Prefer balancing turn count when player stats are provided.
  if (players && players.length === playerCount) {
    const turnCounts = candidates.map((idx) => {
      const p = players[idx];
      return p ? p.completedTruths + p.completedDares + p.skippedCount : 0;
    });
    const minTurns = Math.min(...turnCounts);
    const balanced = candidates.filter((_, i) => (turnCounts[i] ?? 0) <= minTurns + 1);
    if (balanced.length > 0) {
      candidates = balanced;
    }
  }

  const pick = Math.floor(Math.max(0, Math.min(0.9999, rng())) * candidates.length);
  return candidates[pick] ?? 0;
}

/** Create an initial active game session for 2–12 players. */
export function createPartySession(params: {
  mode: TruthDareModeId;
  intensity: TruthDareIntensity;
  ageConfirmed: boolean;
  players: readonly PartyPlayer[];
  totalRounds: number | null;
}): PartySessionState {
  const players = params.players.map((p) => ({
    ...p,
    score: 0,
    streak: 0,
    bestStreak: 0,
    completedTruths: 0,
    completedDares: 0,
    skippedCount: 0,
    doubleDaresLeft: 2,
    lieGuessesCorrect: 0,
    crowdVotes: 0,
  }));

  return {
    mode: params.mode,
    intensity: params.intensity,
    ageConfirmed: params.ageConfirmed,
    totalRounds: params.totalRounds,
    currentRound: 1,
    turnsInCurrentRound: 0,
    players,
    recentPlayerHistory: [],
    usedCardIds: [],
    activeTurn: null,
    bestMomentText: "",
    completedCardsTotal: 0,
    skipsTotal: 0,
    customFunniestPlayerId: null,
    finished: false,
  };
}

/** Record an active Double Dare challenge twist on the current turn. */
export function applyDoubleDareTwist(
  session: PartySessionState,
  challengerIndex: number,
  twistText: string,
): PartySessionState {
  const turn = session.activeTurn;
  const challenger = session.players[challengerIndex];
  const cleanTwist = twistText.trim();
  if (!turn || !challenger || challenger.doubleDaresLeft <= 0 || !cleanTwist) {
    return session;
  }
  const nextPlayers = session.players.map((p, idx) =>
    idx === challengerIndex ? { ...p, doubleDaresLeft: Math.max(0, p.doubleDaresLeft - 1) } : p,
  );
  return {
    ...session,
    players: nextPlayers,
    activeTurn: {
      ...turn,
      doubleDareChallengerName: challenger.name,
      doubleDareTwist: cleanTwist,
    },
  };
}

/** Evaluate Lie Detector guesses and award +5 bonus points per accurate reader. */
export function resolveLieDetector(
  session: PartySessionState,
  actualWasTruth: boolean,
): PartySessionState {
  const turn = session.activeTurn;
  if (!turn) return session;
  const truthKey = actualWasTruth ? "truth" : "lie";
  const nextPlayers = session.players.map((p) => {
    const guess = turn.lieGuesses[p.id];
    if (!guess || guess !== truthKey) return p;
    return {
      ...p,
      score: p.score + 5,
      lieGuessesCorrect: p.lieGuessesCorrect + 1,
    };
  });
  return {
    ...session,
    players: nextPlayers,
    activeTurn: {
      ...turn,
      lieDetectorStep: "revealed",
    },
  };
}

/** Record on-device group tap vote tally and credit crowdVotes on winning player. */
export function finalizeGroupVotes(session: PartySessionState): PartySessionState {
  const turn = session.activeTurn;
  if (!turn) return session;
  const tally: Record<string, number> = {};
  for (const targetId of Object.values(turn.groupVotes)) {
    tally[targetId] = (tally[targetId] ?? 0) + 1;
  }
  let topId: string | null = null;
  let topCount = 0;
  for (const [id, count] of Object.entries(tally)) {
    if (count > topCount) {
      topCount = count;
      topId = id;
    }
  }
  if (!topId) return session;

  const nextPlayers = session.players.map((p) =>
    p.id === topId ? { ...p, crowdVotes: p.crowdVotes + 1, score: p.score + 8 } : p,
  );
  return {
    ...session,
    players: nextPlayers,
    activeTurn: {
      ...turn,
      groupVoteWinnerId: topId,
    },
  };
}

/** Apply Done, Skip, or Not Comfortable resolution and advance round progress. */
export function resolveTurnOutcome(
  session: PartySessionState,
  outcome: "done" | "skip" | "not_comfortable",
  settings: Pick<PartySettings, "scoringEnabled" | "skipPenaltyPoints">,
): PartySessionState {
  const turn = session.activeTurn;
  if (!turn) return session;

  // "Not comfortable" removes the card and waits to draw a replacement cleanly with zero penalty.
  if (outcome === "not_comfortable") {
    const nextUsed = turn.card ? [...session.usedCardIds, turn.card.id] : session.usedCardIds;
    return {
      ...session,
      usedCardIds: nextUsed,
      activeTurn: {
        ...turn,
        card: null,
        resolvedText: "",
        doubleDareChallengerName: null,
        doubleDareTwist: null,
        lieDetectorStep: "idle",
        lieGuesses: {},
        groupVotes: {},
        groupVoteWinnerId: null,
      },
    };
  }

  const playerIdx = turn.playerIndex;
  const nextPlayers = session.players.map((p, idx) => {
    if (idx !== playerIdx) return p;

    if (outcome === "skip") {
      const penalty = settings.scoringEnabled ? settings.skipPenaltyPoints : 0;
      return {
        ...p,
        score: Math.max(0, p.score - penalty),
        streak: 0,
        skippedCount: p.skippedCount + 1,
      };
    }

    const nextStreak = p.streak + 1;
    const basePts = 10;
    const mysteryBonus = turn.isMystery ? 5 : 0;
    const doubleBonus = turn.doubleDareTwist ? 8 : 0;
    const streakBonus = nextStreak >= 2 ? 5 : 0;
    const gained = settings.scoringEnabled ? basePts + mysteryBonus + doubleBonus + streakBonus : 0;
    const cardType = turn.revealedType ?? turn.card?.type ?? "truth";

    return {
      ...p,
      score: p.score + gained,
      streak: nextStreak,
      bestStreak: Math.max(p.bestStreak, nextStreak),
      completedTruths: p.completedTruths + (cardType === "truth" ? 1 : 0),
      completedDares: p.completedDares + (cardType === "dare" ? 1 : 0),
    };
  });

  const turnsInRound = session.turnsInCurrentRound + 1;
  const playerCount = Math.max(1, session.players.length);
  const advanceRound = turnsInRound >= playerCount;
  const nextRound = advanceRound ? session.currentRound + 1 : session.currentRound;
  const isFinished = session.totalRounds !== null && nextRound > session.totalRounds;
  const nextUsed = turn.card ? [...session.usedCardIds, turn.card.id] : session.usedCardIds;

  return {
    ...session,
    players: nextPlayers,
    recentPlayerHistory: [...session.recentPlayerHistory, playerIdx].slice(-12),
    usedCardIds: nextUsed,
    currentRound: isFinished ? session.totalRounds ?? nextRound : nextRound,
    turnsInCurrentRound: advanceRound ? 0 : turnsInRound,
    completedCardsTotal: session.completedCardsTotal + (outcome === "done" ? 1 : 0),
    skipsTotal: session.skipsTotal + (outcome === "skip" ? 1 : 0),
    activeTurn: null,
    finished: isFinished,
  };
}

export interface PartyAwardsSummary {
  leaderboard: PartyPlayer[];
  bravestPlayer: PartyPlayer | null;
  mostSkippedPlayer: PartyPlayer | null;
  sharpestDetector: PartyPlayer | null;
  crowdFavorite: PartyPlayer | null;
  shareText: string;
}

/** Generate end-of-game awards and a privacy-safe recap summary (zero personal answers). */
export function computePartyAwards(session: PartySessionState): PartyAwardsSummary {
  const leaderboard = session.players.toSorted((a, b) => b.score - a.score);
  const bravestPlayer =
    session.players.toSorted(
      (a, b) =>
        b.completedDares + b.completedTruths - (a.completedDares + a.completedTruths),
    )[0] ?? null;
  const mostSkippedPlayer =
    session.players.toSorted((a, b) => b.skippedCount - a.skippedCount)[0] ?? null;
  const sharpestDetector =
    session.players.toSorted((a, b) => b.lieGuessesCorrect - a.lieGuessesCorrect)[0] ?? null;
  const crowdFavorite =
    session.players.find((p) => p.id === session.customFunniestPlayerId) ??
    session.players.toSorted((a, b) => b.crowdVotes - a.crowdVotes)[0] ??
    null;

  const winner = leaderboard[0];
  const lines = [
    `🎉 Truth & Dare Memory Recap (${session.mode.toUpperCase()})`,
    `Rounds played: ${session.currentRound} • Completed cards: ${session.completedCardsTotal}`,
    winner ? `👑 Top Score: ${winner.avatar} ${winner.name} (${winner.score} pts)` : "",
    bravestPlayer
      ? `🦁 Bravest Player: ${bravestPlayer.avatar} ${bravestPlayer.name} (${bravestPlayer.completedDares + bravestPlayer.completedTruths} cards)`
      : "",
    mostSkippedPlayer && mostSkippedPlayer.skippedCount > 0
      ? `🕊️ Peacekeeper (Most Skips): ${mostSkippedPlayer.avatar} ${mostSkippedPlayer.name} (${mostSkippedPlayer.skippedCount})`
      : "",
    crowdFavorite ? `🌟 Funniest Highlight: ${crowdFavorite.avatar} ${crowdFavorite.name}` : "",
    session.bestMomentText ? `✨ Highlight note: ${session.bestMomentText}` : "",
    "No private answers saved or shared — respect & consent always first!",
  ].filter(Boolean);

  return {
    leaderboard,
    bravestPlayer,
    mostSkippedPlayer:
      mostSkippedPlayer && mostSkippedPlayer.skippedCount > 0 ? mostSkippedPlayer : null,
    sharpestDetector:
      sharpestDetector && sharpestDetector.lieGuessesCorrect > 0 ? sharpestDetector : null,
    crowdFavorite,
    shareText: lines.join("\n"),
  };
}
