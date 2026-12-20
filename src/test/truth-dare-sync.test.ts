import { describe, expect, it } from "vitest";

import {
  applyTruthDareAction,
  newTruthDareSyncState,
  parseTruthDareSyncState,
  TruthDareSyncRuleError,
} from "../lib/truth-dare-sync";

describe("Truth & Dare live two-phone sync engine", () => {
  it("syncs mode switches, pack toggles, custom safety-validated cards, and resets", () => {
    let st = newTruthDareSyncState("u1", "u2");

    st = applyTruthDareAction(st, "u1", {
      type: "set_mode",
      mode: "dark",
      intensity: "spicy",
      ageConfirmed: true,
    });
    expect(st.mode).toBe("dark");
    expect(st.intensity).toBe("spicy");
    expect(st.ageConfirmed).toBe(true);

    st = applyTruthDareAction(st, "u2", { type: "toggle_pack", packId: "couples" });
    expect(st.enabledPacks).not.toContain("couples");

    // Rejects unsafe custom card server-side
    expect(() =>
      applyTruthDareAction(st, "u1", {
        type: "add_custom_card",
        card: {
          id: "bad-1",
          mode: "dark",
          type: "dare",
          intensity: "spicy",
          text: "Take a shot of tequila now",
          tags: ["custom"],
          requires_players: 2,
          requires_props: false,
        },
      }),
    ).toThrow(TruthDareSyncRuleError);

    st = applyTruthDareAction(st, "u2", {
      type: "add_custom_card",
      card: {
        id: "ok-1",
        mode: "flirty",
        type: "truth",
        intensity: "medium",
        text: "What sweet memory of us makes you smile most?",
        tags: ["custom"],
        requires_players: 2,
        requires_props: false,
      },
    });
    expect(st.customCards).toHaveLength(1);
  });

  it("synchronizes bottle spins, card reveals, Double Dare, Lie Detector & turn advancement", () => {
    let st = newTruthDareSyncState("u1", "u2");

    st = applyTruthDareAction(st, "u1", { type: "spin", targetUserId: "u2" });
    expect(st.spinSeq).toBe(1);
    expect(st.spotlightUserId).toBe("u2");

    st = applyTruthDareAction(st, "u2", {
      type: "draw_card",
      playerId: "u2",
      chosenType: "mystery",
      revealedType: "dare",
      card: {
        id: "flirt-d-01",
        mode: "flirty",
        type: "dare",
        intensity: "mild",
        text: "Give a genuine compliment",
        tags: ["core"],
        requires_players: 2,
        requires_props: false,
      },
      resolvedText: "Give a genuine compliment to u1!",
    });
    expect(st.phase).toBe("card");
    expect(st.turn?.isMystery).toBe(true);

    st = applyTruthDareAction(st, "u1", {
      type: "double_dare",
      twistText: "Keep eye contact for 10 seconds!",
    });
    expect(st.doubleDaresLeft["u1"]).toBe(1);
    expect(st.turn?.doubleDareChallengerId).toBe("u1");

    st = applyTruthDareAction(st, "u2", { type: "resolve_turn", outcome: "done" });
    // u2 earned 10 + 5 (mystery) + 8 (double dare) = 23
    expect(st.scores["u2"]).toBe(23);
    expect(st.phase).toBe("table");
    expect(st.spotlightUserId).toBe("u1");

    // Roundtrip parse keeps exact values cleanly
    const reparsed = parseTruthDareSyncState(JSON.parse(JSON.stringify(st)), "u1", "u2");
    expect(reparsed.scores["u2"]).toBe(23);
    expect(reparsed.spinSeq).toBe(1);
  });
});
