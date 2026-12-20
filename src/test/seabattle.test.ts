import { describe, expect, it } from "vitest";

import { BOARD_SIZE, FLEET, fire, isValidFleet, newGame, randomFleet, ready, SeaRuleError, viewFor, type SeaState } from "@/lib/seabattle";

function started(): SeaState {
  let s = newGame("a", "b");
  s.players["a"]!.ships = [[0, 1, 2, 3], [8, 9, 10], [16, 17, 18], [24, 25], [32, 33]];
  s.players["b"]!.ships = [[0, 1, 2, 3], [8, 9, 10], [16, 17, 18], [24, 25], [32, 33]];
  s = ready(s, "a", "b");
  s = ready(s, "b", "b");
  return s;
}

describe("sea battle", () => {
  it("random fleets are valid: right ship sizes, on the board, no overlap", () => {
    for (let i = 0; i < 50; i++) {
      const fleet = randomFleet();
      expect(isValidFleet(fleet)).toBe(true);
      expect(fleet.flat().length).toBe(FLEET.reduce((a, b) => a + b, 0));
      expect(Math.max(...fleet.flat())).toBeLessThan(BOARD_SIZE * BOARD_SIZE);
    }
  });

  it("play starts only when both fleets are locked in", () => {
    let s = newGame("a", "b");
    s = ready(s, "a", "b");
    expect(s.turn).toBeNull();
    expect(() => fire(s, "a", 0)).toThrow(SeaRuleError);
    s = ready(s, "b", "b");
    expect(s.turn).toBe("b");
  });

  it("a miss passes the turn, a hit keeps it", () => {
    const s = started();
    expect(() => fire(s, "a", 0)).toThrow("not your turn");
    const hit = fire(s, "b", 0);
    expect(hit.hit).toBe(true);
    expect(hit.state.turn).toBe("b");
    const miss = fire(hit.state, "b", 63);
    expect(miss.hit).toBe(false);
    expect(miss.state.turn).toBe("a");
  });

  it("cannot fire at the same square twice", () => {
    const s = fire(started(), "b", 0).state;
    expect(() => fire(s, "b", 0)).toThrow("already fired");
  });

  it("sinking every ship wins, and hides unsunk ships until then", () => {
    let s = started();
    const cells = s.players["a"]!.ships.flat();
    expect(viewFor(s, "b").them.sunk).toEqual([]);
    for (const c of cells.slice(0, 4)) s = fire(s, "b", c).state;
    expect(viewFor(s, "b").them.sunk).toEqual([[0, 1, 2, 3]]);
    expect(viewFor(s, "b").them.remaining).toBe(4);
    for (const c of cells.slice(4)) s = fire(s, "b", c).state;
    expect(s.winner).toBe("b");
    expect(viewFor(s, "b").won).toBe(true);
    expect(viewFor(s, "a").won).toBe(false);
    expect(() => fire(s, "a", 5)).toThrow("over");
  });
});
