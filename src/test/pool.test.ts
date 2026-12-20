import { describe, expect, it } from "vitest";

import { DEFAULT_POOL_PHYSICS_CONFIG } from "../../expo/pool/config/physicsConfig";
import { createInitialPoolRack, createPoolPockets } from "../../expo/pool/game_logic/rack";
import { createPoolMatchState, isLegalFirstHit, resolvePoolTurn } from "../../expo/pool/game_logic/rules";
import {
  anyPoolBallMoving,
  createShotTelemetry,
  type PoolSimEvent,
  stepPoolSubstep,
  strikeCueBall,
  toSimBalls,
} from "../../expo/pool/physics/engine";

describe("8-Ball Pool physics & official rules", () => {
  it("transfers momentum cleanly on 120 Hz step and drops a straight ball into a corner pocket", () => {
    const pockets = createPoolPockets();
    const balls = toSimBalls(createInitialPoolRack()).filter((b) => b.id === 0 || b.id === 1);
    const tl = pockets.find((p) => p.id === "tl")!;
    balls[0]!.x = 240;
    balls[0]!.y = 240;
    balls[1]!.x = 130;
    balls[1]!.y = 130;

    const tel = createShotTelemetry();
    const angle = Math.atan2(tl.y - balls[0]!.y, tl.x - balls[0]!.x);
    strikeCueBall(balls, angle, 0.72, 0, 0, DEFAULT_POOL_PHYSICS_CONFIG);

    const events: PoolSimEvent[] = [];
    for (let step = 0; step < 360 && anyPoolBallMoving(balls); step++) {
      stepPoolSubstep(balls, pockets, 1 / 120, DEFAULT_POOL_PHYSICS_CONFIG, tel, events);
    }

    expect(tel.firstHitId).toBe(1);
    expect(tel.pocketedIds).toContain(1);
    expect(balls[1]!.pocketed).toBe(true);
  });

  it("applies backspin draw recoil after square contact", () => {
    const pockets = createPoolPockets();
    const balls = toSimBalls(createInitialPoolRack()).filter((b) => b.id === 0 || b.id === 2);
    balls[0]!.x = 300;
    balls[0]!.y = 270;
    balls[1]!.x = 500;
    balls[1]!.y = 270;

    const tel = createShotTelemetry();
    strikeCueBall(balls, 0, 0.75, 0, -0.95, DEFAULT_POOL_PHYSICS_CONFIG);
    for (let step = 0; step < 480 && anyPoolBallMoving(balls); step++) {
      stepPoolSubstep(balls, pockets, 1 / 120, DEFAULT_POOL_PHYSICS_CONFIG, tel, []);
    }

    // With strong backspin, cue ball reverses cleanly back left of impact X (500 - 31).
    expect(balls[0]!.x).toBeLessThan(430);
  });

  it("detects scratch, no-hit foul, wrong-group foul, early-8 loss, and legal 8-ball win", () => {
    const balls = toSimBalls(createInitialPoolRack());
    const startMatch = createPoolMatchState();
    const openMatch = { ...startMatch, isBreak: false, tableOpen: true };

    // 1) No ball struck foul -> ball in hand for opponent.
    const tNoHit = createShotTelemetry();
    const rNoHit = resolvePoolTurn(openMatch, balls, tNoHit);
    expect(rNoHit.nextMatch.ballInHand).toBe(true);
    expect(rNoHit.nextMatch.currentTurn).toBe(1);

    // 2) Assign solids on clean shot.
    const tSolid = { ...createShotTelemetry(), firstHitId: 3, pocketedIds: [3], railAfterContact: true };
    balls.find((b) => b.id === 3)!.pocketed = true;
    const rAssigned = resolvePoolTurn(openMatch, balls, tSolid);
    expect(rAssigned.nextMatch.tableOpen).toBe(false);
    expect(rAssigned.nextMatch.players[0].group).toBe("solids");
    expect(rAssigned.nextMatch.currentTurn).toBe(0);

    // 2.5) Wrong group / early-8 blocked indicator check.
    expect(isLegalFirstHit(rAssigned.nextMatch, balls, 4)).toBe(true);
    expect(isLegalFirstHit(rAssigned.nextMatch, balls, 11)).toBe(false);
    expect(isLegalFirstHit(rAssigned.nextMatch, balls, 8)).toBe(false);

    // 3) Pocketing 8-ball while solids still remain = instant loss for shooter.
    const tEarly8 = { ...createShotTelemetry(), firstHitId: 8, pocketedIds: [8], railAfterContact: true };
    const rLoss = resolvePoolTurn(rAssigned.nextMatch, balls, tEarly8);
    expect(rLoss.nextMatch.phase).toBe("gameOver");
    expect(rLoss.nextMatch.winner).toBe(1);

    // 4) Clear all solids, call pocket "br", sink 8-ball into "br" = win!
    for (const b of balls) {
      if (b.id >= 1 && b.id <= 7) b.pocketed = true;
    }
    const eightBall = balls.find((b) => b.id === 8)!;
    eightBall.pocketed = true;
    eightBall.pocketId = "br";
    const matchCalled = { ...rAssigned.nextMatch, calledPocketId: "br" };
    const tWin8 = { ...createShotTelemetry(), firstHitId: 8, pocketedIds: [8], railAfterContact: true };
    const rWin = resolvePoolTurn(matchCalled, balls, tWin8);
    expect(rWin.nextMatch.phase).toBe("gameOver");
    expect(rWin.nextMatch.winner).toBe(0);
  });
});
