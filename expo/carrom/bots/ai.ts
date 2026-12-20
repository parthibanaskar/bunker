import type { CarromPocket } from "../game_logic/board";
import { baselineSpotForSeat, type CarromMatchState, isStrikerPlacementValid } from "../game_logic/rules";
import type { SimCarromPiece } from "../physics/engine";

export type CarromBotDifficulty = "easy" | "medium" | "hard";

export interface CarromBotShotPlan {
  baselineT: number;
  angle: number;
  power01: number;
}

/** Evaluates legal baseline placement + cut shots across all pockets for Singles or Doubles Carrom bots. */
export function pickCarromBotShot(
  match: CarromMatchState,
  pieces: readonly SimCarromPiece[],
  pockets: readonly CarromPocket[],
  difficulty: CarromBotDifficulty,
  rng: () => number = Math.random,
): CarromBotShotPlan {
  const seat = match.players[match.currentTurn]!;
  const team = seat.team;
  const allowQueen = match.queenStatus === "open" && (difficulty !== "easy" || pieces.filter((p) => !p.pocketed && p.kind === team).length <= 3);

  const targets = pieces.filter((p) => {
    if (p.pocketed || p.kind === "striker") return false;
    if (p.kind === team) return true;
    return allowQueen && p.kind === "queen";
  });

  const candidates: { score: number; t: number; angle: number; power: number }[] = [];
  const tSamples = [-0.85, -0.5, -0.2, 0, 0.2, 0.5, 0.85];

  for (const t of tSamples) {
    const pos = baselineSpotForSeat(seat.seatSide, t);
    if (!isStrikerPlacementValid(pieces, pos.x, pos.y)) continue;

    for (const coin of targets) {
      for (const pk of pockets) {
        const vx = pk.x - coin.x;
        const vy = pk.y - coin.y;
        const dCoinPk = Math.hypot(vx, vy) || 1;
        const dirX = vx / dCoinPk;
        const dirY = vy / dCoinPk;

        const ghostX = coin.x - dirX * (coin.r + 16.5);
        const ghostY = coin.y - dirY * (coin.r + 16.5);
        const sx = ghostX - pos.x;
        const sy = ghostY - pos.y;
        const dStriker = Math.hypot(sx, sy) || 1;
        const aimX = sx / dStriker;
        const aimY = sy / dStriker;

        const align = aimX * dirX + aimY * dirY;
        if (align <= 0.22) continue;

        let score = align * 120 - (dStriker + dCoinPk) * 0.09;
        if (coin.kind === "queen") score += difficulty === "hard" ? 20 : 8;
        // Penalize straight follow-through toward same pocket (scratch risk) on medium/hard.
        if (difficulty === "hard" && align > 0.96 && dCoinPk < 140) {
          score -= 18;
        }
        const power = Math.max(0.35, Math.min(0.92, 0.32 + (dStriker + dCoinPk) / 720));
        candidates.push({ score, t, angle: Math.atan2(sy, sx), power });
      }
    }
  }

  const ordered = candidates.toSorted((a, b) => b.score - a.score);
  if (ordered.length === 0) {
    const fallback = baselineSpotForSeat(seat.seatSide, 0);
    return { baselineT: 0, angle: fallback.defaultAngle + (rng() - 0.5) * 0.2, power01: 0.65 };
  }

  if (difficulty === "easy") {
    const pick = ordered[Math.floor(rng() * Math.min(ordered.length, 5))]!;
    return {
      baselineT: pick.t,
      angle: pick.angle + (rng() - 0.5) * 0.16,
      power01: Math.max(0.35, Math.min(0.9, pick.power + (rng() - 0.5) * 0.16)),
    };
  }

  const best = ordered[0]!;
  if (difficulty === "medium") {
    return {
      baselineT: best.t,
      angle: best.angle + (rng() - 0.5) * 0.045,
      power01: best.power,
    };
  }

  return {
    baselineT: best.t,
    angle: best.angle + (rng() - 0.5) * 0.01,
    power01: best.power,
  };
}
