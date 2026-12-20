import { POOL_TABLE_SPEC } from "../config/theme";
import type { PoolPocket } from "../game_logic/rack";
import { isOnEightBall, type PoolMatchState, playerOwnsBall } from "../game_logic/rules";
import type { SimPoolBall } from "../physics/engine";

export type PoolBotDifficulty = "easy" | "medium" | "hard";

export interface PoolBotShotPlan {
  angle: number;
  power01: number;
  spinX: number;
  spinY: number;
  calledPocketId: string | null;
}

function segmentBlocked(
  balls: readonly SimPoolBall[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ignoreA: number,
  ignoreB: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return false;
  const clearR = POOL_TABLE_SPEC.ballRadius * 1.98;
  const clearSq = clearR * clearR;

  for (const b of balls) {
    if (b.pocketed || b.id === ignoreA || b.id === ignoreB) continue;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / lenSq));
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    const ox = b.x - px;
    const oy = b.y - py;
    if (ox * ox + oy * oy < clearSq) return true;
  }
  return false;
}

/** Evaluates legal object ball + pocket combinations and returns aim, power, English & called pocket. */
export function pickPoolBotShot(
  match: PoolMatchState,
  balls: readonly SimPoolBall[],
  pockets: readonly PoolPocket[],
  difficulty: PoolBotDifficulty,
  rng: () => number = Math.random,
): PoolBotShotPlan {
  const cue = balls.find((b) => b.id === 0);
  const bot = match.players[match.currentTurn];
  if (!cue || cue.pocketed) {
    return { angle: 0, power01: 0.55, spinX: 0, spinY: 0, calledPocketId: null };
  }

  if (match.isBreak) {
    const spread = (rng() - 0.5) * 0.04;
    return { angle: spread, power01: 0.94, spinX: 0, spinY: 0.15, calledPocketId: null };
  }

  const onEight = isOnEightBall(balls, bot);
  const legalTargets = balls.filter((b) => {
    if (b.pocketed || b.id === 0) return false;
    if (onEight) return b.id === 8;
    return b.id !== 8 && playerOwnsBall(bot.group, b.id);
  });

  if (legalTargets.length === 0) {
    return { angle: 0, power01: 0.5, spinX: 0, spinY: 0, calledPocketId: null };
  }

  const r = POOL_TABLE_SPEC.ballRadius;
  const candidates: {
    score: number;
    angle: number;
    power01: number;
    pocketId: string;
    spinY: number;
  }[] = [];

  for (const obj of legalTargets) {
    for (const p of pockets) {
      const toPocketX = p.x - obj.x;
      const toPocketY = p.y - obj.y;
      const pocketDist = Math.hypot(toPocketX, toPocketY) || 1;
      const dirPX = toPocketX / pocketDist;
      const dirPY = toPocketY / pocketDist;

      // Ghost cue center position at impact.
      const ghostX = obj.x - dirPX * (r * 2);
      const ghostY = obj.y - dirPY * (r * 2);
      const cueDx = ghostX - cue.x;
      const cueDy = ghostY - cue.y;
      const cueDist = Math.hypot(cueDx, cueDy) || 1;
      const dirCX = cueDx / cueDist;
      const dirCY = cueDy / cueDist;

      // Alignment dot product (1 = dead straight, <= 0 = impossible back-cut)
      const alignment = dirCX * dirPX + dirCY * dirPY;
      if (alignment <= 0.18) continue;

      const blocked =
        segmentBlocked(balls, cue.x, cue.y, ghostX, ghostY, 0, obj.id) ||
        segmentBlocked(balls, obj.x, obj.y, p.x, p.y, obj.id, -1);

      const angleScore = alignment * 120;
      const distPenalty = (cueDist + pocketDist) * 0.09;
      const blockPenalty = blocked ? 140 : 0;
      const power = Math.max(0.36, Math.min(0.88, 0.34 + (cueDist + pocketDist) / 1550 + (1 - alignment) * 0.18));
      const spinY = alignment > 0.78 ? 0.35 : -0.22;

      candidates.push({
        score: angleScore - distPenalty - blockPenalty,
        angle: Math.atan2(cueDy, cueDx),
        power01: power,
        pocketId: p.id,
        spinY,
      });
    }
  }

  const ordered = candidates.toSorted((a, b) => b.score - a.score);
  if (ordered.length === 0) {
    // Fallback safety nudge toward first legal target
    const target = legalTargets[0]!;
    return {
      angle: Math.atan2(target.y - cue.y, target.x - cue.x),
      power01: 0.48,
      spinX: 0,
      spinY: difficulty === "hard" ? -0.35 : 0,
      calledPocketId: onEight ? pockets[0]!.id : null,
    };
  }

  if (difficulty === "easy") {
    const pick = ordered[Math.floor(rng() * Math.min(ordered.length, 4))]!;
    return {
      angle: pick.angle + (rng() - 0.5) * 0.16,
      power01: Math.max(0.32, Math.min(0.86, pick.power01 + (rng() - 0.5) * 0.18)),
      spinX: 0,
      spinY: 0,
      calledPocketId: onEight ? pick.pocketId : null,
    };
  }

  const best = ordered[0]!;
  if (difficulty === "medium") {
    return {
      angle: best.angle + (rng() - 0.5) * 0.045,
      power01: best.power01,
      spinX: 0,
      spinY: 0,
      calledPocketId: onEight ? best.pocketId : null,
    };
  }

  // Hard: precise shot with deliberate follow/draw & subtle side English.
  return {
    angle: best.angle + (rng() - 0.5) * 0.01,
    power01: best.power01,
    spinX: best.score < 35 ? 0.25 : 0,
    spinY: best.spinY,
    calledPocketId: onEight ? best.pocketId : null,
  };
}
