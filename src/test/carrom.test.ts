import { describe, expect, it } from "vitest";

import { DEFAULT_CARROM_PHYSICS_CONFIG } from "../../expo/carrom/config/physicsConfig";
import { createCarromPockets, createInitialCarromBoard } from "../../expo/carrom/game_logic/board";
import { createCarromMatchState, type QueenStatus, type CarromTeam, resolveCarromTurn } from "../../expo/carrom/game_logic/rules";
import {
  anyCarromPieceMoving,
  flickCarromStriker,
  stepCarromSubstep,
  toSimCarromPieces,
} from "../../expo/carrom/physics/engine";

describe("Carrom physics, Queen cover, striker foul & scoring", () => {
  it("runs low-friction 120 Hz physics and pockets a coin along striker line", () => {
    const pockets = createCarromPockets();
    const pieces = toSimCarromPieces(createInitialCarromBoard()).filter(
      (p) => p.id === "striker" || p.id === "inner-0",
    );
    const striker = pieces.find((p) => p.kind === "striker")!;
    const white = pieces.find((p) => p.kind === "white")!;
    const tl = pockets.find((pk) => pk.id === "tl")!;
    striker.x = 260;
    striker.y = 260;
    white.x = 160;
    white.y = 160;

    const angle = Math.atan2(tl.y - striker.y, tl.x - striker.x);
    flickCarromStriker(pieces, angle, 0.78, DEFAULT_CARROM_PHYSICS_CONFIG);

    const pocketed: ("white" | "black" | "queen" | "striker")[] = [];
    for (let step = 0; step < 360 && anyCarromPieceMoving(pieces); step++) {
      stepCarromSubstep(pieces, pockets, 1 / 120, DEFAULT_CARROM_PHYSICS_CONFIG, pocketed, []);
    }

    expect(pocketed).toContain("white");
  });

  it("enforces Queen cover rule (cover keeps +3, failing cover returns Queen to center)", () => {
    const pieces = toSimCarromPieces(createInitialCarromBoard());
    const base = createCarromMatchState({ mode: "singles" });

    // 1) Sink Queen alone -> needsCover + same shooter keeps turn.
    const rQueen = resolveCarromTurn(base, pieces, ["queen"]);
    expect(rQueen.nextMatch.queenStatus).toBe("needsCover");
    expect(rQueen.nextMatch.currentTurn).toBe(0);

    // 2) Miss cover -> Queen returns to center and turn passes!
    const rMiss = resolveCarromTurn(rQueen.nextMatch, pieces, []);
    expect(rMiss.nextMatch.queenStatus).toBe("open");
    expect(rMiss.returnKinds).toContain("queen");
    expect(rMiss.nextMatch.currentTurn).toBe(1);

    // 3) Sink Queen + own coin in same turn -> covered!
    const rInstant = resolveCarromTurn(base, pieces, ["queen", "white"]);
    expect(rInstant.nextMatch.queenStatus).toBe("covered");
    expect(rInstant.nextMatch.queenTeam).toBe("white");
    expect(rInstant.nextMatch.currentTurn).toBe(0);
  });

  it("handles striker foul piece return, owed return, and 25-pt board scoring", () => {
    const pieces = toSimCarromPieces(createInitialCarromBoard());
    const m0 = createCarromMatchState({ mode: "singles", targetScore: 5 });

    // Striker foul with 0 own pieces pocketed -> owes 1 return and ends turn.
    const rOwe = resolveCarromTurn(m0, pieces, ["striker"]);
    expect(rOwe.foul).toBe(true);
    expect(rOwe.nextMatch.owedReturns.white).toBe(1);
    expect(rOwe.nextMatch.currentTurn).toBe(1);

    // Now force White to have cleared all 9 white pieces with Queen covered and 4 black pieces left.
    let blackCleared = 0;
    for (const p of pieces) {
      if (p.kind === "white" || p.kind === "queen") {
        p.pocketed = true;
      } else if (p.kind === "black" && blackCleared < 5) {
        p.pocketed = true;
        blackCleared += 1;
      }
    }
    const covered: QueenStatus = "covered";
    const whiteTeam: CarromTeam = "white";
    const rAlmost = {
      ...m0,
      queenStatus: covered,
      queenTeam: whiteTeam,
      pocketedCounts: { white: 9, black: 5 },
    };
    const rWin = resolveCarromTurn(rAlmost, pieces, ["white"]);
    expect(rWin.nextMatch.boardWinnerTeam).toBe("white");
    expect(rWin.nextMatch.boardPointsEarned).toBe(7); // 4 black remaining + 3 Queen
    expect(rWin.nextMatch.phase).toBe("matchEnd");
  });
});
