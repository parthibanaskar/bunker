export type SyncModeId = "normal" | "flirty" | "dark";
export type SyncIntensity = "mild" | "medium" | "spicy";
export type SyncCardType = "truth" | "dare";

export interface SyncCustomCard {
  id: string;
  mode: SyncModeId;
  type: SyncCardType;
  intensity: SyncIntensity;
  text: string;
  tags: string[];
  requires_players: number;
  requires_props: boolean;
}

export interface SyncTurnState {
  playerId: string;
  chosenType: SyncCardType | "mystery";
  revealedType: SyncCardType;
  isMystery: boolean;
  card: SyncCustomCard;
  resolvedText: string;
  doubleDareChallengerId: string | null;
  doubleDareTwist: string | null;
  lieDetectorStep: "idle" | "guessing" | "revealed";
  lieGuesses: Record<string, "truth" | "lie">;
  groupVotes: Record<string, string>;
  groupVoteWinnerId: string | null;
}

export interface TruthDareSyncState {
  v: 1;
  hostUserId: string;
  partnerUserId: string | null;
  mode: SyncModeId;
  intensity: SyncIntensity;
  ageConfirmed: boolean;
  enabledPacks: string[];
  customCards: SyncCustomCard[];
  phase: "table" | "card" | "results";
  round: number;
  totalRounds: number | null;
  turnsInRound: number;
  spotlightUserId: string | null;
  recentPlayerIds: string[];
  spinSeq: number;
  usedCardIds: string[];
  turn: SyncTurnState | null;
  scores: Record<string, number>;
  streaks: Record<string, number>;
  truthsDone: Record<string, number>;
  daresDone: Record<string, number>;
  skips: Record<string, number>;
  doubleDaresLeft: Record<string, number>;
  lieGuessesCorrect: Record<string, number>;
  crowdVotes: Record<string, number>;
  bestMomentText: string;
  funniestPlayerId: string | null;
  finished: boolean;
}

const DEFAULT_PACKS = [
  "core",
  "college-life",
  "road-trip",
  "late-night",
  "couples",
  "friends-reunion",
  "custom",
];

const SERVER_BLOCKED_PATTERNS: readonly RegExp[] = [
  /\b(sex|sexual|intercourse|masturbat|orgasm|blowjob|handjob|oral\s+sex|anal|penis|vagina|clit|genitals?|porn|porno|erotic\s+act|threesome|nude|nudity|naked|strip\s+off|take\s+off\s+your\s+(shirt|pants|bra|underwear|clothes)|underwear\s+off|flash\s+your)\b/i,
  /\b(kiss\s+(someone|the\s+person|player|\{)|make\s+out|french\s+kiss|lap\s+dance|sit\s+on\s+.*lap|touch\s+(someone|their|his|her|\{)|grope|spank|lick\s+(someone|body|neck|ear)|bite\s+(someone|neck|ear)|undress)\b/i,
  /\b(shot\s+of|drink\s+(alcohol|beer|vodka|whiskey|rum|tequila|wine|booze)|chug|take\s+a\s+shot|get\s+drunk|smoke\s+(weed|joint|cigarette|vape)|edible|cocaine|meth|heroin|lsd|shrooms|get\s+high)\b/i,
  /\b(kill\s+yourself|self[- ]harm|cut\s+yourself|suicide|overdose|choke|asphyxiat|jump\s+off|break\s+into|shoplift|steal\s+from|drive\s+drunk|prank\s+call\s+911|swat)\b/i,
  /\b(ex['’]?s\s+(phone\s+number|address|nude)|doxx|leak\s+private|non[- ]?player|harass|bully\s+someone\s+online|rape|assault|abuse\s+story|trauma)\b/i,
];

export class TruthDareSyncRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TruthDareSyncRuleError";
  }
}

export function assertSafePromptText(text: string): string {
  const clean = text.trim();
  if (clean.length < 6 || clean.length > 260) {
    throw new TruthDareSyncRuleError("Prompt text must be between 6 and 260 characters");
  }
  for (const pat of SERVER_BLOCKED_PATTERNS) {
    if (pat.test(clean)) {
      throw new TruthDareSyncRuleError("Prompt violates safety and consent rules");
    }
  }
  return clean;
}

/** Initialize a synced two-player Truth & Dare state in a Bunker. */
export function newTruthDareSyncState(hostUserId: string, partnerUserId: string | null): TruthDareSyncState {
  const initScores: Record<string, number> = { [hostUserId]: 0 };
  const initDaresLeft: Record<string, number> = { [hostUserId]: 2 };
  if (partnerUserId) {
    initScores[partnerUserId] = 0;
    initDaresLeft[partnerUserId] = 2;
  }

  return {
    v: 1,
    hostUserId,
    partnerUserId,
    mode: "normal",
    intensity: "medium",
    ageConfirmed: false,
    enabledPacks: [...DEFAULT_PACKS],
    customCards: [],
    phase: "table",
    round: 1,
    totalRounds: 8,
    turnsInRound: 0,
    spotlightUserId: partnerUserId ?? hostUserId,
    recentPlayerIds: [],
    spinSeq: 0,
    usedCardIds: [],
    turn: null,
    scores: initScores,
    streaks: {},
    truthsDone: {},
    daresDone: {},
    skips: {},
    doubleDaresLeft: initDaresLeft,
    lieGuessesCorrect: {},
    crowdVotes: {},
    bestMomentText: "",
    funniestPlayerId: null,
    finished: false,
  };
}

/** Safely parse stored JSON from the games table into TruthDareSyncState. */
export function parseTruthDareSyncState(raw: unknown, fallbackHostId: string, fallbackPartnerId: string | null): TruthDareSyncState {
  if (typeof raw !== "object" || raw === null) {
    return newTruthDareSyncState(fallbackHostId, fallbackPartnerId);
  }
  const r = Object.fromEntries(Object.entries(raw));
  const hostUserId = typeof r["hostUserId"] === "string" ? r["hostUserId"] : fallbackHostId;
  const partnerUserId =
    typeof r["partnerUserId"] === "string" ? r["partnerUserId"] : fallbackPartnerId;

  const base = newTruthDareSyncState(hostUserId, partnerUserId);
  const nextPartner = partnerUserId ?? base.partnerUserId;
  const rawScores = r["scores"];
  const scores =
    typeof rawScores === "object" && rawScores !== null
      ? Object.fromEntries(Object.entries(rawScores).filter((e): e is [string, number] => typeof e[1] === "number"))
      : base.scores;
  const rawDouble = r["doubleDaresLeft"];
  const doubleDaresLeft =
    typeof rawDouble === "object" && rawDouble !== null
      ? Object.fromEntries(Object.entries(rawDouble).filter((e): e is [string, number] => typeof e[1] === "number"))
      : base.doubleDaresLeft;

  if (nextPartner && scores[nextPartner] === undefined) scores[nextPartner] = 0;
  if (nextPartner && doubleDaresLeft[nextPartner] === undefined) doubleDaresLeft[nextPartner] = 2;

  const rawPacks = r["enabledPacks"];
  const rawCustom = r["customCards"];
  const rawRecent = r["recentPlayerIds"];
  const rawUsed = r["usedCardIds"];

  return {
    ...base,
    partnerUserId: nextPartner,
    mode: r["mode"] === "flirty" || r["mode"] === "dark" ? r["mode"] : "normal",
    intensity: r["intensity"] === "mild" || r["intensity"] === "spicy" ? r["intensity"] : "medium",
    ageConfirmed: r["ageConfirmed"] === true,
    enabledPacks: Array.isArray(rawPacks)
      ? rawPacks.filter((x): x is string => typeof x === "string")
      : base.enabledPacks,
    customCards: Array.isArray(rawCustom)
      ? rawCustom.filter(
          (c): c is SyncCustomCard =>
            typeof c === "object" && c !== null && typeof c.id === "string" && typeof c.text === "string",
        )
      : [],
    phase: r["phase"] === "card" || r["phase"] === "results" ? r["phase"] : "table",
    round: typeof r["round"] === "number" ? r["round"] : 1,
    totalRounds:
      typeof r["totalRounds"] === "number" || r["totalRounds"] === null ? r["totalRounds"] : 8,
    turnsInRound: typeof r["turnsInRound"] === "number" ? r["turnsInRound"] : 0,
    spotlightUserId:
      typeof r["spotlightUserId"] === "string" ? r["spotlightUserId"] : base.spotlightUserId,
    recentPlayerIds: Array.isArray(rawRecent)
      ? rawRecent.filter((x): x is string => typeof x === "string")
      : [],
    spinSeq: typeof r["spinSeq"] === "number" ? r["spinSeq"] : 0,
    usedCardIds: Array.isArray(rawUsed)
      ? rawUsed.filter((x): x is string => typeof x === "string")
      : [],
    turn: isSyncTurn(r["turn"]) ? r["turn"] : null,
    scores,
    streaks: numMap(r["streaks"]),
    truthsDone: numMap(r["truthsDone"]),
    daresDone: numMap(r["daresDone"]),
    skips: numMap(r["skips"]),
    doubleDaresLeft,
    lieGuessesCorrect: numMap(r["lieGuessesCorrect"]),
    crowdVotes: numMap(r["crowdVotes"]),
    bestMomentText: typeof r["bestMomentText"] === "string" ? r["bestMomentText"] : "",
    funniestPlayerId:
      typeof r["funniestPlayerId"] === "string" ? r["funniestPlayerId"] : null,
    finished: r["finished"] === true,
  };
}

function numMap(val: unknown): Record<string, number> {
  if (typeof val !== "object" || val === null) return {};
  return Object.fromEntries(Object.entries(val).filter((e): e is [string, number] => typeof e[1] === "number"));
}

function isSyncTurn(val: unknown): val is SyncTurnState {
  if (typeof val !== "object" || val === null) return false;
  const r = Object.fromEntries(Object.entries(val));
  return (
    typeof r["playerId"] === "string" &&
    typeof r["resolvedText"] === "string" &&
    typeof r["card"] === "object" &&
    r["card"] !== null
  );
}

export type TruthDareSyncAction =
  | { type: "set_mode"; mode: SyncModeId; intensity: SyncIntensity; ageConfirmed?: boolean | undefined }
  | { type: "toggle_pack"; packId: string }
  | { type: "add_custom_card"; card: SyncCustomCard }
  | { type: "delete_custom_card"; id: string }
  | { type: "spin"; targetUserId?: string | undefined }
  | {
      type: "draw_card";
      playerId: string;
      chosenType: SyncCardType | "mystery";
      revealedType: SyncCardType;
      card: SyncCustomCard;
      resolvedText: string;
      resetUsedPool?: boolean | undefined;
      replacePreviousCardId?: string | undefined;
    }
  | { type: "double_dare"; twistText: string }
  | { type: "lie_guess"; guess: "truth" | "lie" }
  | { type: "lie_reveal"; actualWasTruth: boolean }
  | { type: "group_vote"; targetUserId: string }
  | { type: "finalize_group_vote" }
  | {
      type: "resolve_turn";
      outcome: "done" | "skip" | "not_comfortable";
      skipPenaltyPoints?: number | undefined;
      scoringEnabled?: boolean | undefined;
    }
  | { type: "set_recap"; bestMomentText?: string | undefined; funniestPlayerId?: string | null | undefined }
  | { type: "reset_game"; totalRounds?: number | null | undefined };

/** Pure state transition engine for 2-player synced Truth & Dare inside Bunker. */
export function applyTruthDareAction(
  state: TruthDareSyncState,
  actorUserId: string,
  action: TruthDareSyncAction,
  rng: () => number = Math.random,
): TruthDareSyncState {
  const roster = state.partnerUserId && state.partnerUserId !== state.hostUserId
    ? [state.hostUserId, state.partnerUserId]
    : [state.hostUserId];

  if (action.type === "set_mode") {
    return {
      ...state,
      mode: action.mode,
      intensity: action.intensity,
      ageConfirmed: state.ageConfirmed || action.ageConfirmed === true,
    };
  }

  if (action.type === "toggle_pack") {
    const exists = state.enabledPacks.includes(action.packId);
    const next = exists
      ? state.enabledPacks.filter((p) => p !== action.packId)
      : [...state.enabledPacks, action.packId];
    if (next.length === 0) throw new TruthDareSyncRuleError("Keep at least one pack active");
    return { ...state, enabledPacks: next };
  }

  if (action.type === "add_custom_card") {
    const cleanText = assertSafePromptText(action.card.text);
    const cleanCard: SyncCustomCard = { ...action.card, text: cleanText };
    return { ...state, customCards: [cleanCard, ...state.customCards].slice(0, 60) };
  }

  if (action.type === "delete_custom_card") {
    return { ...state, customCards: state.customCards.filter((c) => c.id !== action.id) };
  }

  if (action.type === "spin") {
    const len = state.recentPlayerIds.length;
    const blocked =
      len >= 2 && state.recentPlayerIds[len - 1] === state.recentPlayerIds[len - 2]
        ? state.recentPlayerIds[len - 1]
        : null;
    const valid = roster.filter((id) => id !== blocked);
    const pool = valid.length > 0 ? valid : roster;
    const chosen =
      action.targetUserId && pool.includes(action.targetUserId)
        ? action.targetUserId
        : pool[Math.floor(Math.max(0, Math.min(0.9999, rng())) * pool.length)] ?? roster[0]!;

    return {
      ...state,
      phase: "table",
      turn: null,
      spotlightUserId: chosen,
      spinSeq: state.spinSeq + 1,
    };
  }

  if (action.type === "draw_card") {
    const safeText = assertSafePromptText(action.resolvedText);
    const baseUsed = action.resetUsedPool ? [] : state.usedCardIds;
    const nextUsed = action.replacePreviousCardId
      ? [...baseUsed, action.replacePreviousCardId]
      : baseUsed;
    return {
      ...state,
      phase: "card",
      spotlightUserId: action.playerId,
      usedCardIds: nextUsed,
      turn: {
        playerId: action.playerId,
        chosenType: action.chosenType,
        revealedType: action.revealedType,
        isMystery: action.chosenType === "mystery",
        card: action.card,
        resolvedText: safeText,
        doubleDareChallengerId: null,
        doubleDareTwist: null,
        lieDetectorStep: "idle",
        lieGuesses: {},
        groupVotes: {},
        groupVoteWinnerId: null,
      },
    };
  }

  if (action.type === "double_dare") {
    if (!state.turn) throw new TruthDareSyncRuleError("No active card");
    const left = state.doubleDaresLeft[actorUserId] ?? 2;
    if (left <= 0) throw new TruthDareSyncRuleError("No Double Dare tokens left");
    const cleanTwist = assertSafePromptText(action.twistText);
    return {
      ...state,
      doubleDaresLeft: { ...state.doubleDaresLeft, [actorUserId]: left - 1 },
      turn: {
        ...state.turn,
        doubleDareChallengerId: actorUserId,
        doubleDareTwist: cleanTwist,
      },
    };
  }

  if (action.type === "lie_guess") {
    if (!state.turn) return state;
    return {
      ...state,
      turn: {
        ...state.turn,
        lieDetectorStep: "guessing",
        lieGuesses: { ...state.turn.lieGuesses, [actorUserId]: action.guess },
      },
    };
  }

  if (action.type === "lie_reveal") {
    if (!state.turn) return state;
    const key = action.actualWasTruth ? "truth" : "lie";
    const nextScores = { ...state.scores };
    const nextLie = { ...state.lieGuessesCorrect };
    for (const [uid, guess] of Object.entries(state.turn.lieGuesses)) {
      if (guess === key) {
        nextScores[uid] = (nextScores[uid] ?? 0) + 5;
        nextLie[uid] = (nextLie[uid] ?? 0) + 1;
      }
    }
    return {
      ...state,
      scores: nextScores,
      lieGuessesCorrect: nextLie,
      turn: { ...state.turn, lieDetectorStep: "revealed" },
    };
  }

  if (action.type === "group_vote") {
    if (!state.turn) return state;
    return {
      ...state,
      turn: {
        ...state.turn,
        groupVotes: { ...state.turn.groupVotes, [actorUserId]: action.targetUserId },
      },
    };
  }

  if (action.type === "finalize_group_vote") {
    if (!state.turn) return state;
    const tally: Record<string, number> = {};
    for (const tid of Object.values(state.turn.groupVotes)) {
      tally[tid] = (tally[tid] ?? 0) + 1;
    }
    let winnerId: string | null = null;
    let best = 0;
    for (const [tid, c] of Object.entries(tally)) {
      if (c > best) {
        best = c;
        winnerId = tid;
      }
    }
    if (!winnerId) return state;
    return {
      ...state,
      scores: { ...state.scores, [winnerId]: (state.scores[winnerId] ?? 0) + 8 },
      crowdVotes: { ...state.crowdVotes, [winnerId]: (state.crowdVotes[winnerId] ?? 0) + 1 },
      turn: { ...state.turn, groupVoteWinnerId: winnerId },
    };
  }

  if (action.type === "resolve_turn") {
    if (!state.turn) return state;
    const pid = state.turn.playerId;
    const nextUsed = [...state.usedCardIds, state.turn.card.id];

    if (action.outcome === "not_comfortable") {
      return {
        ...state,
        phase: "table",
        usedCardIds: nextUsed,
        turn: null,
      };
    }

    const scoringOn = action.scoringEnabled ?? true;
    const nextScores = { ...state.scores };
    const nextStreaks = { ...state.streaks };
    const nextTruths = { ...state.truthsDone };
    const nextDares = { ...state.daresDone };
    const nextSkips = { ...state.skips };

    if (action.outcome === "skip") {
      nextStreaks[pid] = 0;
      nextSkips[pid] = (nextSkips[pid] ?? 0) + 1;
      const pen = scoringOn ? action.skipPenaltyPoints ?? 0 : 0;
      nextScores[pid] = Math.max(0, (nextScores[pid] ?? 0) - pen);
    } else {
      const streak = (nextStreaks[pid] ?? 0) + 1;
      nextStreaks[pid] = streak;
      const bonus =
        10 +
        (state.turn.isMystery ? 5 : 0) +
        (state.turn.doubleDareTwist ? 8 : 0) +
        (streak >= 2 ? 5 : 0);
      if (scoringOn) nextScores[pid] = (nextScores[pid] ?? 0) + bonus;
      if (state.turn.revealedType === "truth") {
        nextTruths[pid] = (nextTruths[pid] ?? 0) + 1;
      } else {
        nextDares[pid] = (nextDares[pid] ?? 0) + 1;
      }
    }

    const turnsInRound = state.turnsInRound + 1;
    const playerCount = Math.max(1, roster.length);
    const advanceRound = turnsInRound >= playerCount;
    const nextRound = advanceRound ? state.round + 1 : state.round;
    const isFinished = state.totalRounds !== null && nextRound > state.totalRounds;
    const otherPlayer = roster.find((id) => id !== pid) ?? pid;

    return {
      ...state,
      phase: isFinished ? "results" : "table",
      usedCardIds: nextUsed,
      recentPlayerIds: [...state.recentPlayerIds, pid].slice(-12),
      spotlightUserId: otherPlayer,
      turnsInRound: advanceRound ? 0 : turnsInRound,
      round: isFinished ? state.totalRounds ?? nextRound : nextRound,
      finished: isFinished,
      turn: null,
      scores: nextScores,
      streaks: nextStreaks,
      truthsDone: nextTruths,
      daresDone: nextDares,
      skips: nextSkips,
    };
  }

  if (action.type === "set_recap") {
    return {
      ...state,
      phase: "results",
      bestMomentText: action.bestMomentText !== undefined ? action.bestMomentText : state.bestMomentText,
      funniestPlayerId: action.funniestPlayerId !== undefined ? action.funniestPlayerId : state.funniestPlayerId,
    };
  }

  // reset_game
  const fresh = newTruthDareSyncState(state.hostUserId, state.partnerUserId);
  return {
    ...fresh,
    mode: state.mode,
    intensity: state.intensity,
    ageConfirmed: state.ageConfirmed,
    enabledPacks: state.enabledPacks,
    customCards: state.customCards,
    totalRounds: action.totalRounds !== undefined ? action.totalRounds : state.totalRounds,
  };
}
