import { CARROM_BOARD_SPEC } from "../config/theme";

export type CarromPieceKind = "white" | "black" | "queen" | "striker";

export interface CarromPiece {
  id: string;
  kind: CarromPieceKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  pocketed: boolean;
}

export interface CarromPocket {
  id: string;
  x: number;
  y: number;
  r: number;
}

export function createCarromPockets(): CarromPocket[] {
  const { size, pocketOffset, pocketRadius } = CARROM_BOARD_SPEC;
  return [
    { id: "tl", x: pocketOffset, y: pocketOffset, r: pocketRadius },
    { id: "tr", x: size - pocketOffset, y: pocketOffset, r: pocketRadius },
    { id: "bl", x: pocketOffset, y: size - pocketOffset, r: pocketRadius },
    { id: "br", x: size - pocketOffset, y: size - pocketOffset, r: pocketRadius },
  ];
}

/**
 * Standard 19-piece Carrom center layout (1 Red Queen, 9 White, 9 Black)
 * arranged in concentric hexagonal rings plus the weighted striker on the bottom baseline.
 */
export function createInitialCarromBoard(): CarromPiece[] {
  const { center, pieceRadius, strikerRadius, size, baselineOffset } = CARROM_BOARD_SPEC;
  const step = pieceRadius * 2 + 1.1;
  const pieces: CarromPiece[] = [
    {
      id: "queen",
      kind: "queen",
      x: center,
      y: center,
      vx: 0,
      vy: 0,
      r: pieceRadius,
      pocketed: false,
    },
  ];

  // Inner ring of 6 alternating colors (3 white, 3 black).
  for (let i = 0; i < 6; i++) {
    const angle = (-90 + i * 60) * (Math.PI / 180);
    const kind: CarromPieceKind = i % 2 === 0 ? "white" : "black";
    pieces.push({
      id: `inner-${i}`,
      kind,
      x: center + Math.cos(angle) * step,
      y: center + Math.sin(angle) * step,
      vx: 0,
      vy: 0,
      r: pieceRadius,
      pocketed: false,
    });
  }

  // Outer ring of 12 (6 hex vertices + 6 midpoints) preserving 9 white and 9 black total.
  for (let i = 0; i < 6; i++) {
    const vAngle = (-90 + i * 60) * (Math.PI / 180);
    const vertexKind: CarromPieceKind = i % 2 === 0 ? "white" : "black";
    pieces.push({
      id: `outer-v-${i}`,
      kind: vertexKind,
      x: center + Math.cos(vAngle) * (step * 2),
      y: center + Math.sin(vAngle) * (step * 2),
      vx: 0,
      vy: 0,
      r: pieceRadius,
      pocketed: false,
    });

    const mAngle = (-60 + i * 60) * (Math.PI / 180);
    const midDist = step * Math.sqrt(3);
    const midKind: CarromPieceKind = i % 2 === 0 ? "black" : "white";
    pieces.push({
      id: `outer-m-${i}`,
      kind: midKind,
      x: center + Math.cos(mAngle) * midDist,
      y: center + Math.sin(mAngle) * midDist,
      vx: 0,
      vy: 0,
      r: pieceRadius,
      pocketed: false,
    });
  }

  // Striker on the bottom baseline ready for Step 1 visual inspection.
  pieces.push({
    id: "striker",
    kind: "striker",
    x: center,
    y: size - baselineOffset,
    vx: 0,
    vy: 0,
    r: strikerRadius,
    pocketed: false,
  });

  return pieces;
}
