import { describe, expect, it } from "vitest";

import {
  canPlayCard,
  cardPointValue,
  createStandardDeck,
  scoreHand,
  UNO_COLORS,
  type UnoCard,
  type UnoPlayerConfig,
  UnoRuleError,
  UnoRules,
  type UnoState,
} from "../lib/uno";

const PLAYERS_2: UnoPlayerConfig[] = [
  { id: "p1", name: "You", avatar: "🐱", isBot: false },
  { id: "p2", name: "Bot", avatar: "🦊", isBot: true, difficulty: "medium" },
];

const PLAYERS_3: UnoPlayerConfig[] = [
  ...PLAYERS_2,
  { id: "p3", name: "Fox", avatar: "🐺", isBot: true, difficulty: "hard" },
];

function deterministicState(overrides: Partial<UnoState> = {}): UnoState {
  const base = UnoRules.createMatch(PLAYERS_3, { rng: () => 0.42 });
  return {
    ...base,
    awaitingOpeningWild: false,
    currentTurn: 0,
    direction: 1,
    activeColor: "red",
    discardPile: [{ id: "top", color: "red", value: "5" }],
    drawnPlayableCardId: null,
    vulnerableLastCardIndex: null,
    ...overrides,
  };
}

describe("UNO rules & deck", () => {
  it("builds a valid 108-card deck with exact counts per color and wild", () => {
    const deck = createStandardDeck(() => 0.5);
    expect(deck).toHaveLength(108);

    for (const color of UNO_COLORS) {
      const ofColor = deck.filter((c) => c.color === color);
      expect(ofColor).toHaveLength(25);
      expect(ofColor.filter((c) => c.value === "0")).toHaveLength(1);
      for (const v of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "draw2"] as const) {
        expect(ofColor.filter((c) => c.value === v)).toHaveLength(2);
      }
    }
    expect(deck.filter((c) => c.value === "wild")).toHaveLength(4);
    expect(deck.filter((c) => c.value === "wild4")).toHaveLength(4);
  });

  it("deals 7 cards each and handles non-wild4 opening cards properly", () => {
    const state = UnoRules.createMatch(PLAYERS_3, { rng: () => 0.3 });
    expect(state.players.every((p) => p.hand.length >= 7)).toBe(true);
    expect(state.discardPile[0]!.value).not.toBe("wild4");
  });

  it("handles Skip card in 3-player match", () => {
    const skipCard: UnoCard = { id: "s1", color: "red", value: "skip" };
    const s = deterministicState();
    s.players[0]!.hand = [skipCard, { id: "r2", color: "red", value: "2" }];
    const next = UnoRules.playCard(s, 0, "s1");
    expect(next.currentTurn).toBe(2); // skips player 1
    expect(next.lastEvent?.kind).toBe("skip");
  });

  it("handles Reverse in 3-player match and acts as Skip in 2-player match", () => {
    const revCard: UnoCard = { id: "rv1", color: "red", value: "reverse" };
    const s3 = deterministicState();
    s3.players[0]!.hand = [revCard, { id: "r2", color: "red", value: "2" }];
    const n3 = UnoRules.playCard(s3, 0, "rv1");
    expect(n3.direction).toBe(-1);
    expect(n3.currentTurn).toBe(2);

    const s2 = UnoRules.createMatch(PLAYERS_2, { rng: () => 0.4 });
    const forced2: UnoState = {
      ...s2,
      awaitingOpeningWild: false,
      currentTurn: 0,
      direction: 1,
      activeColor: "red",
      discardPile: [{ id: "top", color: "red", value: "3" }],
    };
    forced2.players[0]!.hand = [revCard, { id: "r2", color: "red", value: "2" }];
    const n2 = UnoRules.playCard(forced2, 0, "rv1");
    expect(n2.currentTurn).toBe(0); // Reverse acts as Skip in 2-player
  });

  it("handles Draw 2 making next player draw 2 and lose turn", () => {
    const d2: UnoCard = { id: "d2", color: "red", value: "draw2" };
    const s = deterministicState();
    const p1Before = s.players[1]!.hand.length;
    s.players[0]!.hand = [d2, { id: "r9", color: "red", value: "9" }];
    const next = UnoRules.playCard(s, 0, "d2");
    expect(next.players[1]!.hand.length).toBe(p1Before + 2);
    expect(next.currentTurn).toBe(2);
    expect(next.lastEvent?.kind).toBe("draw2");
  });

  it("handles Wild and Wild Draw 4 with color choice and penalty", () => {
    const w4: UnoCard = { id: "w4", color: "wild", value: "wild4" };
    const s = deterministicState();
    const p1Before = s.players[1]!.hand.length;
    s.players[0]!.hand = [w4, { id: "r9", color: "blue", value: "9" }];
    expect(() => UnoRules.playCard(s, 0, "w4")).toThrow(UnoRuleError);

    const next = UnoRules.playCard(s, 0, "w4", "green");
    expect(next.activeColor).toBe("green");
    expect(next.players[1]!.hand.length).toBe(p1Before + 4);
    expect(next.currentTurn).toBe(2);
    expect(next.lastEvent?.kind).toBe("wild4");
  });

  it("allows playing drawn card immediately if playable, or passing turn", () => {
    const s = deterministicState({
      drawPile: [{ id: "drawn-blue-5", color: "blue", value: "5" }],
    });
    s.players[0]!.hand = [{ id: "g1", color: "green", value: "1" }];
    const afterDraw = UnoRules.drawOne(s, 0);
    expect(afterDraw.currentTurn).toBe(0);
    expect(afterDraw.drawnPlayableCardId).toBe("drawn-blue-5");
    expect(canPlayCard({ id: "drawn-blue-5", color: "blue", value: "5" }, afterDraw.discardPile[0]!, "red")).toBe(true);

    const afterPass = UnoRules.passAfterDraw(afterDraw, 0);
    expect(afterPass.currentTurn).toBe(1);
    expect(afterPass.drawnPlayableCardId).toBeNull();
  });

  it("marks uncalled LAST CARD as vulnerable and applies +2 penalty when caught", () => {
    const s = deterministicState();
    s.players[0]!.hand = [
      { id: "c1", color: "red", value: "7" },
      { id: "c2", color: "blue", value: "9" },
    ];
    const afterPlay = UnoRules.playCard(s, 0, "c1");
    expect(afterPlay.players[0]!.hand).toHaveLength(1);
    expect(afterPlay.vulnerableLastCardIndex).toBe(0);

    const afterCatch = UnoRules.catchLastCard(afterPlay, 1);
    expect(afterCatch.players[0]!.hand).toHaveLength(3);
    expect(afterCatch.vulnerableLastCardIndex).toBeNull();
    expect(afterCatch.lastEvent?.kind).toBe("caught");

    // Calling LAST CARD before playing avoids vulnerability
    const armed = UnoRules.callLastCard(s, 0);
    const safePlay = UnoRules.playCard(armed, 0, "c1");
    expect(safePlay.vulnerableLastCardIndex).toBeNull();
  });

  it("reshuffles discard pile (keeping top card) when draw pile runs out", () => {
    const s = deterministicState({
      drawPile: [],
      discardPile: [
        { id: "old1", color: "blue", value: "2" },
        { id: "old2", color: "green", value: "4" },
        { id: "top", color: "yellow", value: "9" },
      ],
    });
    const next = UnoRules.drawOne(s, 0, () => 0.1);
    expect(next.reshuffleCount).toBe(1);
    expect(next.discardPile).toEqual([{ id: "top", color: "yellow", value: "9" }]);
    expect(next.drawPile).toHaveLength(1);
  });

  it("scores number=face, action=20, wild=50 and ends match at 500 points", () => {
    const hand: UnoCard[] = [
      { id: "n7", color: "red", value: "7" },
      { id: "a1", color: "blue", value: "skip" },
      { id: "w1", color: "wild", value: "wild" },
    ];
    expect(cardPointValue(hand[0]!)).toBe(7);
    expect(cardPointValue(hand[1]!)).toBe(20);
    expect(cardPointValue(hand[2]!)).toBe(50);
    expect(scoreHand(hand)).toBe(77);

    const s = deterministicState();
    s.players[0]!.score = 430;
    s.players[0]!.hand = [{ id: "last", color: "red", value: "5" }];
    s.players[1]!.hand = [hand[0]!, hand[2]!]; // 57 pts
    s.players[2]!.hand = [hand[1]!]; // 20 pts -> total 77 pts -> 430 + 77 = 507 >= 500!

    const won = UnoRules.playCard(s, 0, "last");
    expect(won.roundPointsEarned).toBe(77);
    expect(won.players[0]!.score).toBe(507);
    expect(won.phase).toBe("matchEnd");
    expect(won.matchWinnerIndex).toBe(0);
  });
});
