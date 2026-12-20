import { describe, expect, it } from "vitest";

import { MODE_LIST, MODE_THEMES } from "../../expo/truth_dare/config/theme";
import {
  drawNonRepeatingCard,
  filterDeckCards,
  loadDeckCards,
  resolveCardPlaceholders,
} from "../../expo/truth_dare/content/engine";
import {
  applyDoubleDareTwist,
  computePartyAwards,
  createPartyPlayer,
  createPartySession,
  DEFAULT_PARTY_SETTINGS,
  finalizeGroupVotes,
  pickNextPlayerIndex,
  resolveLieDetector,
  resolveTurnOutcome,
} from "../../expo/truth_dare/game_logic/gameState";
import {
  CONSENT_REMINDER_TEXT,
  filterSafeCards,
  NOT_COMFORTABLE_NOTE,
  validateCardSafety,
} from "../../expo/truth_dare/safety";

describe("Truth & Dare themes, safety, deck engine & game rules", () => {
  it("defines distinct nightlife palettes for Normal, Flirty, and Dark modes", () => {
    expect(MODE_LIST).toHaveLength(3);
    expect(MODE_THEMES.normal.background).toBe("#14123A");
    expect(MODE_THEMES.flirty.background).toBe("#2A0F24");
    expect(MODE_THEMES.dark.background).toBe("#0A0A0F");

    expect(MODE_THEMES.normal.requiresAgeGate).toBe(false);
    expect(MODE_THEMES.flirty.requiresAgeGate).toBe(true);
    expect(MODE_THEMES.dark.requiresAgeGate).toBe(true);
  });

  it("includes explicit respect and stop consent reminder text", () => {
    expect(CONSENT_REMINDER_TEXT.toLowerCase()).toContain("stop");
    expect(CONSENT_REMINDER_TEXT.toLowerCase()).toContain("skip");
    expect(NOT_COMFORTABLE_NOTE).toBe("No problem, next one");
  });

  it("provides at least 150 curated safety-filtered cards per mode", () => {
    const all = loadDeckCards();
    const normalCards = all.filter((c) => c.mode === "normal");
    const flirtyCards = all.filter((c) => c.mode === "flirty");
    const darkCards = all.filter((c) => c.mode === "dark");

    expect(normalCards.length).toBeGreaterThanOrEqual(150);
    expect(flirtyCards.length).toBeGreaterThanOrEqual(150);
    expect(darkCards.length).toBeGreaterThanOrEqual(150);

    // Every curated card must pass validateCardSafety cleanly.
    expect(filterSafeCards(all)).toHaveLength(all.length);
  });

  it("blocks unsafe prompts across custom cards and AI output", () => {
    expect(validateCardSafety("Take a shot of vodka right now").safe).toBe(false);
    expect(validateCardSafety("Describe your favorite explicit sex act").safe).toBe(false);
    expect(validateCardSafety("Kiss {player} on the neck for 5 seconds").safe).toBe(false);
    expect(validateCardSafety("Compliment {player}'s confidence genuinely").safe).toBe(true);
  });

  it("resolves {player} and {next_player} placeholders and avoids repeats until pool exhaustion", () => {
    const text = resolveCardPlaceholders("Tell {next_player} why {player} wins!", 0, ["Alex", "Sam", "Kai"], () => 0);
    expect(text).toBe("Tell Sam why Sam wins!");

    const all = loadDeckCards();
    const normalMildTruths = filterDeckCards(all, {
      mode: "normal",
      maxIntensity: "mild",
      playerCount: 3,
      type: "truth",
      enabledPacks: ["core"],
    });
    expect(normalMildTruths.length).toBe(25);

    const twoPlayerFiltered = filterDeckCards(all, {
      mode: "normal",
      maxIntensity: "mild",
      playerCount: 2,
      type: "truth",
      enabledPacks: ["core"],
    });
    expect(twoPlayerFiltered.length).toBeLessThan(normalMildTruths.length);

    const used: string[] = [];
    for (let i = 0; i < normalMildTruths.length; i++) {
      const draw = drawNonRepeatingCard(all, {
        mode: "normal",
        maxIntensity: "mild",
        playerCount: 3,
        type: "truth",
        enabledPacks: ["core"],
        usedCardIds: used,
      });
      expect(draw.card).not.toBeNull();
      expect(draw.poolExhaustedReset).toBe(false);
      if (draw.card) used.push(draw.card.id);
    }

    const wrapDraw = drawNonRepeatingCard(all, {
      mode: "normal",
      maxIntensity: "mild",
      playerCount: 3,
      type: "truth",
      enabledPacks: ["core"],
      usedCardIds: used,
    });
    expect(wrapDraw.card).not.toBeNull();
    expect(wrapDraw.poolExhaustedReset).toBe(true);
  });

  it("never picks the same player more than twice in a row on smart spinner", () => {
    for (let i = 0; i < 40; i++) {
      const next = pickNextPlayerIndex(2, [0, 0], undefined, () => 0);
      expect(next).toBe(1);
    }
  });

  it("handles Done, Mystery/Double Dare bonuses, Not comfortable swap, Lie Detector & Group Vote", () => {
    const players = [createPartyPlayer(0, "Ava"), createPartyPlayer(1, "Leo"), createPartyPlayer(2, "Mia")];
    let session = createPartySession({
      mode: "flirty",
      intensity: "spicy",
      ageConfirmed: true,
      players,
      totalRounds: 4,
    });

    const cards = loadDeckCards();
    const sampleDare = cards.find((c) => c.type === "dare")!;
    session = {
      ...session,
      activeTurn: {
        playerIndex: 0,
        chosenType: "mystery",
        revealedType: "dare",
        isMystery: true,
        card: sampleDare,
        resolvedText: sampleDare.text,
        doubleDareChallengerName: null,
        doubleDareTwist: null,
        lieDetectorStep: "idle",
        lieGuesses: {},
        groupVotes: { v1: players[1]!.id, v2: players[1]!.id },
        groupVoteWinnerId: null,
      },
    };

    session = applyDoubleDareTwist(session, 1, "Whisper the whole dare");
    expect(session.players[1]!.doubleDaresLeft).toBe(1);
    session = finalizeGroupVotes(session);
    expect(session.players[1]!.crowdVotes).toBe(1);

    // Not comfortable clears card cleanly with zero penalty and preserves round
    const swapped = resolveTurnOutcome(session, "not_comfortable", DEFAULT_PARTY_SETTINGS);
    expect(swapped.activeTurn?.card).toBeNull();
    expect(swapped.players[0]!.skippedCount).toBe(0);

    // Re-attach & finish turn with Lie Detector test + Done
    const done = resolveTurnOutcome(session, "done", DEFAULT_PARTY_SETTINGS);
    // 10 base + 5 mystery + 8 double dare = 23
    expect(done.players[0]!.score).toBe(23);

    const truthSession = {
      ...done,
      activeTurn: {
        playerIndex: 0,
        chosenType: "truth" as const,
        revealedType: "truth" as const,
        isMystery: false,
        card: cards.find((c) => c.type === "truth")!,
        resolvedText: "Honest answer",
        doubleDareChallengerName: null,
        doubleDareTwist: null,
        lieDetectorStep: "guessing" as const,
        lieGuesses: { [players[1]!.id]: "truth" as const, [players[2]!.id]: "lie" as const },
        groupVotes: {},
        groupVoteWinnerId: null,
      },
    };
    const lied = resolveLieDetector(truthSession, true);
    expect(lied.players[1]!.lieGuessesCorrect).toBe(1);
    expect(lied.players[2]!.lieGuessesCorrect).toBe(0);

    const recap = computePartyAwards(lied);
    expect(recap.shareText).toContain("Truth & Dare Memory Recap");
    expect(recap.shareText).not.toContain("Honest answer");
  });
});
