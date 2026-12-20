import { describe, expect, it } from "vitest";

import { createCarromPockets, createInitialCarromBoard } from "../../expo/carrom/game_logic/board";
import { CARROM_BOARD_SPEC } from "../../expo/carrom/config/theme";
import { POOL_TABLE_SPEC } from "../../expo/pool/config/theme";
import { createInitialPoolRack, createPoolPockets } from "../../expo/pool/game_logic/rack";

describe("Pool Step 1 rack & Carrom Step 1 board", () => {
  it("sets up 16 non-overlapping pool balls with 8-ball centered and split back corners", () => {
    const balls = createInitialPoolRack();
    const pockets = createPoolPockets();
    expect(balls).toHaveLength(16);
    expect(pockets).toHaveLength(6);

    const cue = balls.find((b) => b.id === 0);
    const eight = balls.find((b) => b.id === 8);
    expect(cue?.group).toBe("cue");
    expect(cue?.x).toBeLessThan(POOL_TABLE_SPEC.headStringX);
    expect(eight?.y).toBe(POOL_TABLE_SPEC.centerY);

    const rackBalls = balls.slice(1);
    const cornerA = rackBalls[10]!;
    const cornerB = rackBalls[14]!;
    expect(new Set([cornerA.group, cornerB.group])).toEqual(new Set(["solid", "stripe"]));

    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const d = Math.hypot(balls[i]!.x - balls[j]!.x, balls[i]!.y - balls[j]!.y);
        expect(d).toBeGreaterThan(POOL_TABLE_SPEC.ballRadius * 1.99);
      }
    }
  });

  it("sets up 19 non-overlapping carrom pieces (9W, 9B, 1Q) plus centered striker and 4 pockets", () => {
    const all = createInitialCarromBoard();
    const pockets = createCarromPockets();
    expect(pockets).toHaveLength(4);
    expect(all).toHaveLength(20);

    expect(all.filter((p) => p.kind === "white")).toHaveLength(9);
    expect(all.filter((p) => p.kind === "black")).toHaveLength(9);
    expect(all.filter((p) => p.kind === "queen")).toHaveLength(1);
    expect(all.filter((p) => p.kind === "striker")).toHaveLength(1);

    const queen = all.find((p) => p.kind === "queen")!;
    expect(queen.x).toBe(CARROM_BOARD_SPEC.center);
    expect(queen.y).toBe(CARROM_BOARD_SPEC.center);

    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const d = Math.hypot(all[i]!.x - all[j]!.x, all[i]!.y - all[j]!.y);
        expect(d).toBeGreaterThan(all[i]!.r + all[j]!.r - 0.01);
      }
    }
  });
});
