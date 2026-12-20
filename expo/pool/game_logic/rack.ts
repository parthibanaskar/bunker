import { BALL_COLORS, POOL_TABLE_SPEC } from "../config/theme";

export type PoolBallGroup = "cue" | "solid" | "eight" | "stripe";

export interface PoolBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  group: PoolBallGroup;
  color: string;
  pocketed: boolean;
}

export interface PoolPocket {
  id: string;
  x: number;
  y: number;
  r: number;
  kind: "corner" | "side";
}

/** Six recessed pockets matching standard 8-ball geometry. */
export function createPoolPockets(): PoolPocket[] {
  const { viewWidth, viewHeight, railThickness, cornerPocketR, sidePocketR } = POOL_TABLE_SPEC;
  const left = railThickness + 4;
  const right = viewWidth - railThickness - 4;
  const top = railThickness + 4;
  const bottom = viewHeight - railThickness - 4;
  const midX = viewWidth * 0.5;
  return [
    { id: "tl", x: left, y: top, r: cornerPocketR, kind: "corner" },
    { id: "tm", x: midX, y: top - 6, r: sidePocketR, kind: "side" },
    { id: "tr", x: right, y: top, r: cornerPocketR, kind: "corner" },
    { id: "bl", x: left, y: bottom, r: cornerPocketR, kind: "corner" },
    { id: "bm", x: midX, y: bottom + 6, r: sidePocketR, kind: "side" },
    { id: "br", x: right, y: bottom, r: cornerPocketR, kind: "corner" },
  ];
}

function ballGroupOf(id: number): PoolBallGroup {
  if (id === 0) return "cue";
  if (id === 8) return "eight";
  return id <= 7 ? "solid" : "stripe";
}

/**
 * Standard 15-ball triangle rack at the foot spot (8-ball centered in row 3,
 * one solid and one stripe in the back corners) plus the off-white cue ball behind the head string.
 */
export function createInitialPoolRack(): PoolBall[] {
  const { ballRadius, footSpotX, headStringX, centerY } = POOL_TABLE_SPEC;
  const rowStepX = ballRadius * Math.sqrt(3) + 0.8;
  const colStepY = ballRadius * 2 + 0.7;

  // Triangle slots ordered row by row (1, 2, 3, 4, 5 balls).
  // Index 4 is exact center of row 3 (8-ball); indices 10 and 14 are the back corners (solid vs stripe).
  const rackOrder = [1, 9, 2, 10, 8, 3, 11, 4, 14, 6, 5, 13, 15, 7, 12];

  const balls: PoolBall[] = [
    {
      id: 0,
      x: headStringX - 40,
      y: centerY,
      vx: 0,
      vy: 0,
      group: "cue",
      color: BALL_COLORS[0]!,
      pocketed: false,
    },
  ];

  let cursor = 0;
  for (let row = 0; row < 5; row++) {
    const x = footSpotX + row * rowStepX;
    const startY = centerY - (row * colStepY) * 0.5;
    for (let col = 0; col <= row; col++) {
      const id = rackOrder[cursor]!;
      cursor += 1;
      balls.push({
        id,
        x,
        y: startY + col * colStepY,
        vx: 0,
        vy: 0,
        group: ballGroupOf(id),
        color: BALL_COLORS[id]!,
        pocketed: false,
      });
    }
  }

  return balls;
}
