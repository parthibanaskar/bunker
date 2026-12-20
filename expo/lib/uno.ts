export type UnoColor = "red" | "yellow" | "green" | "blue";
export type UnoCardColor = UnoColor | "wild";
export type UnoValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild4";

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoValue;
}

export type BotDifficulty = "easy" | "medium" | "hard";

export interface UnoPlayerConfig {
  id: string;
  name: string;
  avatar: string;
  isBot: boolean;
  difficulty?: BotDifficulty;
}

export interface UnoPlayer extends UnoPlayerConfig {
  hand: UnoCard[];
  score: number;
  calledLastCard: boolean;
}

export type UnoPhase = "playing" | "roundEnd" | "matchEnd";

export type UnoEventKind =
  | "deal"
  | "play"
  | "draw"
  | "shuffle"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild4"
  | "lastCard"
  | "caught"
  | "roundWin"
  | "matchWin";

export interface UnoEvent {
  id: number;
  kind: UnoEventKind;
  actorIndex: number;
  targetIndex?: number;
  chosenColor?: UnoColor;
  card?: UnoCard;
  text: string;
}

export interface RoundScoreItem {
  playerId: string;
  name: string;
  cardsLeft: number;
  pointsGiven: number;
}

export interface UnoState {
  players: UnoPlayer[];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  direction: 1 | -1;
  currentTurn: number;
  drawnPlayableCardId: string | null;
  awaitingOpeningWild: boolean;
  vulnerableLastCardIndex: number | null;
  phase: UnoPhase;
  roundNumber: number;
  targetScore: number;
  roundWinnerIndex: number | null;
  roundPointsEarned: number;
  roundBreakdown: RoundScoreItem[];
  matchWinnerIndex: number | null;
  reshuffleCount: number;
  eventSeq: number;
  lastEvent: UnoEvent | null;
}

export class UnoRuleError extends Error {}

export const UNO_COLORS: readonly UnoColor[] = ["red", "yellow", "green", "blue"];
export const TARGET_MATCH_SCORE = 500;

export function shuffleWithRng<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/** Build the standard 108-card deck: 4 colors (0 once, 1-9 twice, Skip/Reverse/Draw2 twice) + 4 Wild + 4 Wild Draw 4. */
export function createStandardDeck(rng: () => number = Math.random): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;
  const push = (color: UnoCardColor, value: UnoValue) => {
    seq += 1;
    deck.push({ id: `card-${seq}`, color, value });
  };

  for (const color of UNO_COLORS) {
    push(color, "0");
    const twice: UnoValue[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "draw2"];
    for (const val of twice) {
      push(color, val);
      push(color, val);
    }
  }
  for (let i = 0; i < 4; i++) {
    push("wild", "wild");
    push("wild", "wild4");
  }
  return shuffleWithRng(deck, rng);
}

export function cardPointValue(card: UnoCard): number {
  if (card.value === "wild" || card.value === "wild4") return 50;
  if (card.value === "skip" || card.value === "reverse" || card.value === "draw2") return 20;
  return Number(card.value) || 0;
}

export function scoreHand(hand: readonly UnoCard[]): number {
  return hand.reduce((sum, c) => sum + cardPointValue(c), 0);
}

export function canPlayCard(card: UnoCard, topCard: UnoCard, activeColor: UnoColor): boolean {
  if (card.color === "wild") return true;
  if (card.color === activeColor) return true;
  return card.value === topCard.value;
}

function wrapIndex(index: number, count: number): number {
  return ((index % count) + count) % count;
}

function drawFromPileInternal(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number,
  rng: () => number,
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[]; reshuffled: boolean } {
  let draw = [...drawPile];
  let discard = [...discardPile];
  const drawn: UnoCard[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (draw.length === 0) {
      if (discard.length <= 1) break;
      const top = discard[discard.length - 1]!;
      draw = shuffleWithRng(discard.slice(0, -1), rng);
      discard = [top];
      reshuffled = true;
    }
    const next = draw.shift();
    if (next) drawn.push(next);
  }

  return { drawn, drawPile: draw, discardPile: discard, reshuffled };
}

/** Pure, UI-independent UNO game rules engine supporting 2-4 players and rounds to 500 points. */
export const UnoRules = {
  createMatch(
    configs: readonly UnoPlayerConfig[],
    options: { targetScore?: number; rng?: () => number; roundNumber?: number; carryScores?: number[] } = {},
  ): UnoState {
    if (configs.length < 2 || configs.length > 4) {
      throw new UnoRuleError("UNO requires 2 to 4 players.");
    }
    const rng = options.rng ?? Math.random;
    const targetScore = options.targetScore ?? TARGET_MATCH_SCORE;
    const roundNumber = options.roundNumber ?? 1;

    const deck = createStandardDeck(rng);
    const players: UnoPlayer[] = configs.map((cfg, idx) => ({
      ...cfg,
      hand: deck.splice(0, 7),
      score: options.carryScores?.[idx] ?? 0,
      calledLastCard: false,
    }));

    // Flip starting card; reshuffle Wild Draw 4 back into deck until non-wild4 appears.
    let top = deck.shift()!;
    while (top.value === "wild4" && deck.length > 0) {
      deck.push(top);
      const reshuffled = shuffleWithRng(deck, rng);
      deck.splice(0, deck.length, ...reshuffled);
      top = deck.shift()!;
    }

    let drawPile = deck;
    let discardPile: UnoCard[] = [top];
    let direction: 1 | -1 = 1;
    let currentTurn = 0;
    let activeColor: UnoColor = top.color === "wild" ? "red" : top.color;
    let awaitingOpeningWild = false;
    let reshuffleCount = 0;
    let openingNote = "Match color, number, or symbol!";
    let openingEvent: UnoEventKind = "deal";

    if (top.value === "wild") {
      awaitingOpeningWild = true;
      openingNote = `${players[0]!.name} chooses the starting color!`;
      openingEvent = "wild";
    } else if (top.value === "skip") {
      currentTurn = wrapIndex(1, players.length);
      openingNote = `Opening Skip — ${players[0]!.name} skipped!`;
      openingEvent = "skip";
    } else if (top.value === "reverse") {
      direction = -1;
      currentTurn = players.length === 2 ? 1 : wrapIndex(-1, players.length);
      openingNote = players.length === 2 ? `Opening Reverse — ${players[1]!.name} starts!` : "Opening Reverse!";
      openingEvent = "reverse";
    } else if (top.value === "draw2") {
      const res = drawFromPileInternal(drawPile, discardPile, 2, rng);
      drawPile = res.drawPile;
      discardPile = res.discardPile;
      if (res.reshuffled) reshuffleCount += 1;
      players[0]!.hand = [...players[0]!.hand, ...res.drawn];
      currentTurn = wrapIndex(1, players.length);
      openingNote = `Opening +2 — ${players[0]!.name} draws 2!`;
      openingEvent = "draw2";
    }

    return {
      players,
      drawPile,
      discardPile,
      activeColor,
      direction,
      currentTurn,
      drawnPlayableCardId: null,
      awaitingOpeningWild,
      vulnerableLastCardIndex: null,
      phase: "playing",
      roundNumber,
      targetScore,
      roundWinnerIndex: null,
      roundPointsEarned: 0,
      roundBreakdown: [],
      matchWinnerIndex: null,
      reshuffleCount,
      eventSeq: 1,
      lastEvent: {
        id: 1,
        kind: openingEvent,
        actorIndex: currentTurn,
        card: top,
        text: openingNote,
      },
    };
  },

  startNextRound(state: UnoState, rng: () => number = Math.random): UnoState {
    if (state.phase === "matchEnd") return state;
    const carryScores = state.players.map((p) => p.score);
    const configs: UnoPlayerConfig[] = state.players.map(({ id, name, avatar, isBot, difficulty }) => ({
      id,
      name,
      avatar,
      isBot,
      ...(difficulty ? { difficulty } : {}),
    }));
    return UnoRules.createMatch(configs, {
      targetScore: state.targetScore,
      rng,
      roundNumber: state.roundNumber + 1,
      carryScores,
    });
  },

  resolveOpeningWild(state: UnoState, playerIndex: number, color: UnoColor): UnoState {
    if (state.phase !== "playing" || !state.awaitingOpeningWild || playerIndex !== state.currentTurn) {
      return state;
    }
    const seq = state.eventSeq + 1;
    return {
      ...state,
      activeColor: color,
      awaitingOpeningWild: false,
      eventSeq: seq,
      lastEvent: {
        id: seq,
        kind: "wild",
        actorIndex: playerIndex,
        chosenColor: color,
        text: `${state.players[playerIndex]!.name} picked ${color.toUpperCase()}!`,
      },
    };
  },

  playCard(
    state: UnoState,
    playerIndex: number,
    cardId: string,
    chosenColor?: UnoColor,
    rng: () => number = Math.random,
  ): UnoState {
    if (state.phase !== "playing") throw new UnoRuleError("Round is already over.");
    if (state.awaitingOpeningWild) throw new UnoRuleError("Choose the opening Wild color first.");
    if (playerIndex !== state.currentTurn) throw new UnoRuleError("Not your turn.");
    if (state.drawnPlayableCardId && state.drawnPlayableCardId !== cardId) {
      throw new UnoRuleError("You may only play the drawn card or pass.");
    }

    const actor = state.players[playerIndex]!;
    const cardIdx = actor.hand.findIndex((c) => c.id === cardId);
    if (cardIdx < 0) throw new UnoRuleError("Card not in hand.");
    const card = actor.hand[cardIdx]!;
    const topCard = state.discardPile[state.discardPile.length - 1]!;

    if (!canPlayCard(card, topCard, state.activeColor)) {
      throw new UnoRuleError("Card does not match color, number, or symbol.");
    }
    if (card.color === "wild" && !chosenColor) {
      throw new UnoRuleError("Wild card requires choosing a color.");
    }

    const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
    const nextActor = players[playerIndex]!;
    nextActor.hand = nextActor.hand.filter((c) => c.id !== cardId);

    const count = players.length;
    let drawPile = [...state.drawPile];
    let discardPile = [...state.discardPile, card];
    let reshuffleCount = state.reshuffleCount;
    let direction: 1 | -1 = state.direction;
    let nextTurn = wrapIndex(playerIndex + direction, count);
    const nextColor: UnoColor = card.color === "wild" ? chosenColor! : card.color;
    let eventKind: UnoEventKind = "play";
    let targetIndex: number | undefined;
    let note = `${nextActor.name} played ${card.color === "wild" ? "" : `${card.color} `}${card.value}`;

    if (nextActor.hand.length === 0) {
      const breakdown: RoundScoreItem[] = players.map((p, idx) => {
        if (idx === playerIndex) return { playerId: p.id, name: p.name, cardsLeft: 0, pointsGiven: 0 };
        const pts = scoreHand(p.hand);
        return { playerId: p.id, name: p.name, cardsLeft: p.hand.length, pointsGiven: pts };
      });
      const earned = breakdown.reduce((sum, item) => sum + item.pointsGiven, 0);
      nextActor.score += earned;
      const wonMatch = nextActor.score >= state.targetScore;
      const seq = state.eventSeq + 1;
      return {
        ...state,
        players,
        drawPile,
        discardPile,
        activeColor: nextColor,
        drawnPlayableCardId: null,
        vulnerableLastCardIndex: null,
        phase: wonMatch ? "matchEnd" : "roundEnd",
        roundWinnerIndex: playerIndex,
        roundPointsEarned: earned,
        roundBreakdown: breakdown,
        matchWinnerIndex: wonMatch ? playerIndex : null,
        reshuffleCount,
        eventSeq: seq,
        lastEvent: {
          id: seq,
          kind: wonMatch ? "matchWin" : "roundWin",
          actorIndex: playerIndex,
          chosenColor: nextColor,
          card,
          text: wonMatch ? `${nextActor.name} wins the match (${nextActor.score} pts)!` : `${nextActor.name} wins Round ${state.roundNumber} (+${earned})!`,
        },
      };
    }

    if (card.value === "skip") {
      targetIndex = wrapIndex(playerIndex + direction, count);
      nextTurn = wrapIndex(playerIndex + direction * 2, count);
      eventKind = "skip";
      note = `${nextActor.name} skipped ${players[targetIndex]!.name}!`;
    } else if (card.value === "reverse") {
      direction = direction === 1 ? -1 : 1;
      if (count === 2) {
        // In 2-player, Reverse acts as Skip so the current player goes again.
        targetIndex = wrapIndex(playerIndex + 1, count);
        nextTurn = playerIndex;
        note = `${nextActor.name} reversed (Skip!)`;
      } else {
        nextTurn = wrapIndex(playerIndex + direction, count);
        note = `${nextActor.name} reversed direction!`;
      }
      eventKind = "reverse";
    } else if (card.value === "draw2") {
      targetIndex = wrapIndex(playerIndex + direction, count);
      const res = drawFromPileInternal(drawPile, discardPile, 2, rng);
      drawPile = res.drawPile;
      discardPile = res.discardPile;
      if (res.reshuffled) reshuffleCount += 1;
      players[targetIndex]!.hand.push(...res.drawn);
      players[targetIndex]!.calledLastCard = false;
      nextTurn = wrapIndex(playerIndex + direction * 2, count);
      eventKind = "draw2";
      note = `${players[targetIndex]!.name} draws +2!`;
    } else if (card.value === "wild") {
      eventKind = "wild";
      note = `${nextActor.name} switched to ${nextColor.toUpperCase()}!`;
    } else if (card.value === "wild4") {
      targetIndex = wrapIndex(playerIndex + direction, count);
      const res = drawFromPileInternal(drawPile, discardPile, 4, rng);
      drawPile = res.drawPile;
      discardPile = res.discardPile;
      if (res.reshuffled) reshuffleCount += 1;
      players[targetIndex]!.hand.push(...res.drawn);
      players[targetIndex]!.calledLastCard = false;
      nextTurn = wrapIndex(playerIndex + direction * 2, count);
      eventKind = "wild4";
      note = `${nextColor.toUpperCase()}! ${players[targetIndex]!.name} draws +4!`;
    }

    // Track whether the player dropped to 1 card without calling LAST CARD.
    let vulnerable: number | null = null;
    if (nextActor.hand.length === 1) {
      if (!nextActor.calledLastCard) vulnerable = playerIndex;
    } else {
      nextActor.calledLastCard = false;
    }

    const seq = state.eventSeq + 1;
    return {
      ...state,
      players,
      drawPile,
      discardPile,
      activeColor: nextColor,
      direction,
      currentTurn: nextTurn,
      drawnPlayableCardId: null,
      vulnerableLastCardIndex: vulnerable,
      reshuffleCount,
      eventSeq: seq,
      lastEvent: {
        id: seq,
        kind: eventKind,
        actorIndex: playerIndex,
        ...(targetIndex !== undefined ? { targetIndex } : {}),
        chosenColor: nextColor,
        card,
        text: note,
      },
    };
  },

  drawOne(state: UnoState, playerIndex: number, rng: () => number = Math.random): UnoState {
    if (state.phase !== "playing") throw new UnoRuleError("Round is already over.");
    if (state.awaitingOpeningWild) throw new UnoRuleError("Choose the opening Wild color first.");
    if (playerIndex !== state.currentTurn) throw new UnoRuleError("Not your turn.");
    if (state.drawnPlayableCardId) throw new UnoRuleError("Already drew a playable card this turn.");

    const res = drawFromPileInternal(state.drawPile, state.discardPile, 1, rng);
    const drawnCard = res.drawn[0];
    const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
    const actor = players[playerIndex]!;
    if (drawnCard) {
      actor.hand.push(drawnCard);
      actor.calledLastCard = false;
    }

    const topCard = res.discardPile[res.discardPile.length - 1]!;
    const playable = drawnCard ? canPlayCard(drawnCard, topCard, state.activeColor) : false;
    const nextTurn = playable ? playerIndex : wrapIndex(playerIndex + state.direction, players.length);
    const seq = state.eventSeq + 1;

    return {
      ...state,
      players,
      drawPile: res.drawPile,
      discardPile: res.discardPile,
      currentTurn: nextTurn,
      drawnPlayableCardId: playable && drawnCard ? drawnCard.id : null,
      vulnerableLastCardIndex: null,
      reshuffleCount: state.reshuffleCount + (res.reshuffled ? 1 : 0),
      eventSeq: seq,
      lastEvent: {
        id: seq,
        kind: res.reshuffled ? "shuffle" : "draw",
        actorIndex: playerIndex,
        ...(drawnCard ? { card: drawnCard } : {}),
        text: playable
          ? `${actor.name} drew a playable card!`
          : `${actor.name} drew 1 card.`,
      },
    };
  },

  passAfterDraw(state: UnoState, playerIndex: number): UnoState {
    if (state.phase !== "playing" || playerIndex !== state.currentTurn || !state.drawnPlayableCardId) {
      return state;
    }
    const nextTurn = wrapIndex(playerIndex + state.direction, state.players.length);
    const seq = state.eventSeq + 1;
    return {
      ...state,
      currentTurn: nextTurn,
      drawnPlayableCardId: null,
      eventSeq: seq,
      lastEvent: {
        id: seq,
        kind: "draw",
        actorIndex: playerIndex,
        text: `${state.players[playerIndex]!.name} kept the card.`,
      },
    };
  },

  callLastCard(state: UnoState, playerIndex: number): UnoState {
    if (state.phase !== "playing") return state;
    const actor = state.players[playerIndex];
    if (!actor || actor.hand.length > 2) return state;
    const players = state.players.map((p, idx) =>
      idx === playerIndex ? { ...p, calledLastCard: true } : p,
    );
    const seq = state.eventSeq + 1;
    return {
      ...state,
      players,
      vulnerableLastCardIndex: state.vulnerableLastCardIndex === playerIndex ? null : state.vulnerableLastCardIndex,
      eventSeq: seq,
      lastEvent: {
        id: seq,
        kind: "lastCard",
        actorIndex: playerIndex,
        text: `${actor.name} shouted LAST CARD!`,
      },
    };
  },

  catchLastCard(state: UnoState, catcherIndex: number, rng: () => number = Math.random): UnoState {
    if (state.phase !== "playing") return state;
    const targetIdx = state.vulnerableLastCardIndex;
    if (targetIdx === null || targetIdx === catcherIndex) return state;

    const res = drawFromPileInternal(state.drawPile, state.discardPile, 2, rng);
    const players = state.players.map((p, idx) =>
      idx === targetIdx
        ? { ...p, hand: [...p.hand, ...res.drawn], calledLastCard: false }
        : p,
    );
    const seq = state.eventSeq + 1;
    return {
      ...state,
      players,
      drawPile: res.drawPile,
      discardPile: res.discardPile,
      vulnerableLastCardIndex: null,
      reshuffleCount: state.reshuffleCount + (res.reshuffled ? 1 : 0),
      eventSeq: seq,
      lastEvent: {
        id: seq,
        kind: "caught",
        actorIndex: catcherIndex,
        targetIndex: targetIdx,
        text: `${players[catcherIndex]!.name} caught ${players[targetIdx]!.name} (+2 cards)!`,
      },
    };
  },

  chooseBestWildColor(hand: readonly UnoCard[]): UnoColor {
    const counts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
    for (const c of hand) {
      if (c.color !== "wild") counts[c.color] += 1;
    }
    let best: UnoColor = "red";
    for (const col of UNO_COLORS) {
      if (counts[col] > counts[best]) best = col;
    }
    return best;
  },

  pickBotMove(
    state: UnoState,
    botIndex: number,
    rng: () => number = Math.random,
  ):
    | { type: "openingColor"; color: UnoColor }
    | { type: "play"; cardId: string; color?: UnoColor; shouldCallLast: boolean }
    | { type: "draw" }
    | { type: "pass" } {
    const bot = state.players[botIndex]!;
    const difficulty = bot.difficulty ?? "medium";
    const bestColor = UnoRules.chooseBestWildColor(bot.hand);

    if (state.awaitingOpeningWild) {
      return { type: "openingColor", color: bestColor };
    }

    const topCard = state.discardPile[state.discardPile.length - 1]!;
    if (state.drawnPlayableCardId) {
      const card = bot.hand.find((c) => c.id === state.drawnPlayableCardId);
      if (card && canPlayCard(card, topCard, state.activeColor)) {
        return {
          type: "play",
          cardId: card.id,
          ...(card.color === "wild" ? { color: bestColor } : {}),
          shouldCallLast: bot.hand.length === 2,
        };
      }
      return { type: "pass" };
    }

    const playable = bot.hand.filter((c) => canPlayCard(c, topCard, state.activeColor));
    if (playable.length === 0) return { type: "draw" };

    let chosen: UnoCard;
    if (difficulty === "easy") {
      chosen = playable[Math.floor(rng() * playable.length)]!;
    } else if (difficulty === "hard") {
      const nextPlayer = state.players[wrapIndex(botIndex + state.direction, state.players.length)]!;
      const attack = nextPlayer.hand.length <= 2
        ? playable.find((c) => c.value === "wild4" || c.value === "draw2" || c.value === "skip" || c.value === "reverse")
        : undefined;
      const nonWild = playable
        .filter((c) => c.color !== "wild")
        .toSorted((a, b) => cardPointValue(b) - cardPointValue(a))[0];
      const wildOnly = playable.find((c) => c.value === "wild") ?? playable[0]!;
      chosen = attack ?? nonWild ?? wildOnly;
    } else {
      chosen = playable.find((c) => c.color !== "wild") ?? playable.find((c) => c.value === "wild") ?? playable[0]!;
    }

    const forgetChance = difficulty === "easy" ? 0.45 : difficulty === "medium" ? 0.2 : 0.04;
    const shouldCallLast = bot.hand.length === 2 && rng() >= forgetChance;

    return {
      type: "play",
      cardId: chosen.id,
      ...(chosen.color === "wild" ? { color: bestColor } : {}),
      shouldCallLast,
    };
  },
};
