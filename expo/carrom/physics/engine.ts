import {
  type CarromPhysicsConfig,
  DEFAULT_CARROM_PHYSICS_CONFIG,
  getCarromPlayBounds,
} from "../config/physicsConfig";
import { CARROM_BOARD_SPEC } from "../config/theme";
import type { CarromPiece, CarromPieceKind, CarromPocket } from "../game_logic/board";

export interface SimCarromPiece extends CarromPiece {
  mass: number;
  rotAngle: number;
  dropScale: number;
  pocketId: string | null;
}

export interface CarromSimEvent {
  kind: "piece" | "wall" | "pocket";
  x: number;
  y: number;
  strength: number;
  pieceKind: CarromPieceKind;
  pocketId?: string;
}

export interface CarromAimGuide {
  endX: number;
  endY: number;
  hitKind: CarromPieceKind | null;
  bounceX: number | null;
  bounceY: number | null;
  targetEndX: number | null;
  targetEndY: number | null;
}

export function toSimCarromPieces(
  pieces: readonly CarromPiece[],
  cfg: CarromPhysicsConfig = DEFAULT_CARROM_PHYSICS_CONFIG,
): SimCarromPiece[] {
  return pieces.map((p) => ({
    ...p,
    mass: p.kind === "striker" ? cfg.strikerMass : cfg.pieceMass,
    rotAngle: 0,
    dropScale: p.pocketed ? 0 : 1,
    pocketId: null,
  }));
}

export function anyCarromPieceMoving(pieces: readonly SimCarromPiece[]): boolean {
  for (const p of pieces) {
    if (p.pocketed) continue;
    if (p.vx !== 0 || p.vy !== 0) return true;
  }
  return false;
}

/** Applies slingshot flick impulse to the striker. */
export function flickCarromStriker(
  pieces: SimCarromPiece[],
  angleRad: number,
  power01: number,
  cfg: CarromPhysicsConfig = DEFAULT_CARROM_PHYSICS_CONFIG,
): number {
  const striker = pieces.find((p) => p.kind === "striker");
  if (!striker || striker.pocketed) return 0;
  const clamped = Math.max(0.05, Math.min(1, power01));
  const speed =
    cfg.minFlickSpeed + Math.pow(clamped, cfg.powerCurveExp) * (cfg.maxFlickSpeed - cfg.minFlickSpeed);
  striker.vx = Math.cos(angleRad) * speed;
  striker.vy = Math.sin(angleRad) * speed;
  return speed;
}

/** Deterministic 120 Hz sub-step for powdered Carrom board physics. */
export function stepCarromSubstep(
  pieces: SimCarromPiece[],
  pockets: readonly CarromPocket[],
  dt: number,
  cfg: CarromPhysicsConfig,
  pocketedThisTurn: CarromPieceKind[],
  eventsOut: CarromSimEvent[],
): void {
  const bounds = getCarromPlayBounds();

  for (const p of pieces) {
    if (p.pocketed) {
      if (p.dropScale > 0) p.dropScale = Math.max(0, p.dropScale - dt * 6);
      continue;
    }

    p.mass = p.kind === "striker" ? cfg.strikerMass : cfg.pieceMass;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 0.001) {
      // Controlled powdered friction + gentle high-speed drag so shots settle naturally without endless gliding.
      const decel = (cfg.surfaceFriction * 240 + speed * 0.45) * dt;
      const nextSpeed = Math.max(0, speed - decel);
      if (nextSpeed <= cfg.stopSpeed) {
        p.vx = 0;
        p.vy = 0;
      } else {
        const factor = nextSpeed / speed;
        p.vx *= factor;
        p.vy *= factor;
        p.rotAngle += nextSpeed * dt * 0.12;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Corner pocket capture + gentle rim pull near lip.
    for (const pk of pockets) {
      const dx = pk.x - p.x;
      const dy = pk.y - p.y;
      const dist = Math.hypot(dx, dy);
      const captureR = pk.r * cfg.pocketCaptureScale;
      if (dist < captureR) {
        p.pocketed = true;
        p.vx = 0;
        p.vy = 0;
        p.dropScale = 1;
        p.pocketId = pk.id;
        p.x = pk.x;
        p.y = pk.y;
        pocketedThisTurn.push(p.kind);
        eventsOut.push({
          kind: "pocket",
          x: pk.x,
          y: pk.y,
          strength: Math.min(1, speed / 480 + 0.3),
          pieceKind: p.kind,
          pocketId: pk.id,
        });
        break;
      }
      if (dist < captureR + 9 && speed > 4) {
        p.vx += (dx / (dist || 1)) * cfg.rimPullStrength * dt;
        p.vy += (dy / (dist || 1)) * cfg.rimPullStrength * dt;
      }
    }
    if (p.pocketed) continue;

    // Frame rebounds cleanly inside walnut inner edges.
    const minCoord = bounds.min + p.r;
    const maxCoord = bounds.max - p.r;
    let wallStrength = 0;

    if (p.x < minCoord) {
      p.x = minCoord;
      wallStrength = Math.abs(p.vx) / cfg.maxFlickSpeed;
      p.vx = Math.abs(p.vx) * cfg.restitutionWall;
    } else if (p.x > maxCoord) {
      p.x = maxCoord;
      wallStrength = Math.abs(p.vx) / cfg.maxFlickSpeed;
      p.vx = -Math.abs(p.vx) * cfg.restitutionWall;
    }

    if (p.y < minCoord) {
      p.y = minCoord;
      wallStrength = Math.max(wallStrength, Math.abs(p.vy) / cfg.maxFlickSpeed);
      p.vy = Math.abs(p.vy) * cfg.restitutionWall;
    } else if (p.y > maxCoord) {
      p.y = maxCoord;
      wallStrength = Math.max(wallStrength, Math.abs(p.vy) / cfg.maxFlickSpeed);
      p.vy = -Math.abs(p.vy) * cfg.restitutionWall;
    }

    if (wallStrength > 0.035) {
      eventsOut.push({
        kind: "wall",
        x: p.x,
        y: p.y,
        strength: Math.min(1, wallStrength * 1.4),
        pieceKind: p.kind,
      });
    }
  }

  // Mass-weighted elastic disc-disc collisions.
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i]!;
    if (a.pocketed) continue;
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j]!;
      if (b.pocketed) continue;

      const minDist = a.r + b.r;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) continue;

      const dist = Math.sqrt(distSq) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;

      const invMa = 1 / a.mass;
      const invMb = 1 / b.mass;
      const invSum = invMa + invMb;

      const overlap = minDist - dist;
      a.x -= nx * overlap * (invMa / invSum);
      a.y -= ny * overlap * (invMa / invSum);
      b.x += nx * overlap * (invMb / invSum);
      b.y += ny * overlap * (invMb / invSum);

      const rvx = a.vx - b.vx;
      const rvy = a.vy - b.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal <= 0) continue;

      const impulse = ((1 + cfg.restitutionPiece) * velAlongNormal) / invSum;
      a.vx -= impulse * invMa * nx;
      a.vy -= impulse * invMa * ny;
      b.vx += impulse * invMb * nx;
      b.vy += impulse * invMb * ny;

      const strength = Math.min(1, velAlongNormal / (cfg.maxFlickSpeed * 0.72));
      if (strength > 0.03) {
        eventsOut.push({
          kind: "piece",
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          strength,
          pieceKind: a.kind === "striker" ? b.kind : a.kind,
        });
      }
    }
  }
}

/** Finds non-overlapping spot near center when returning a coin or Queen to the board. */
export function findCenterReturnSpot(pieces: readonly SimCarromPiece[], radius: number): { x: number; y: number } {
  const { center } = CARROM_BOARD_SPEC;
  const free = (cx: number, cy: number) => {
    for (const p of pieces) {
      if (p.pocketed) continue;
      if (Math.hypot(p.x - cx, p.y - cy) < p.r + radius + 1.5) return false;
    }
    return true;
  };
  if (free(center, center)) return { x: center, y: center };
  for (let ring = 1; ring <= 8; ring++) {
    const dist = ring * (radius * 2 + 2);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const px = center + Math.cos(a) * dist;
      const py = center + Math.sin(a) * dist;
      if (free(px, py)) return { x: px, y: py };
    }
  }
  return { x: center, y: center };
}

/** Computes striker dotted path, first hit point, and predicted target & striker deflection rays. */
export function computeCarromAimGuide(
  pieces: readonly SimCarromPiece[],
  angleRad: number,
): CarromAimGuide | null {
  const striker = pieces.find((p) => p.kind === "striker");
  if (!striker || striker.pocketed) return null;

  const bounds = getCarromPlayBounds();
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);

  let bestT = 1e9;
  let hitPiece: SimCarromPiece | null = null;

  for (const p of pieces) {
    if (p.pocketed || p.kind === "striker") continue;
    const sumR = striker.r + p.r;
    const ox = striker.x - p.x;
    const oy = striker.y - p.y;
    const bCoef = ox * dx + oy * dy;
    const cCoef = ox * ox + oy * oy - sumR * sumR;
    const disc = bCoef * bCoef - cCoef;
    if (disc < 0) continue;
    const t = -bCoef - Math.sqrt(disc);
    if (t > 0.01 && t < bestT) {
      bestT = t;
      hitPiece = p;
    }
  }

  const wallMin = bounds.min + striker.r;
  const wallMax = bounds.max - striker.r;
  const wallTs: number[] = [];
  if (dx > 0.0001) wallTs.push((wallMax - striker.x) / dx);
  if (dx < -0.0001) wallTs.push((wallMin - striker.x) / dx);
  if (dy > 0.0001) wallTs.push((wallMax - striker.y) / dy);
  if (dy < -0.0001) wallTs.push((wallMin - striker.y) / dy);
  const minWallT = wallTs.filter((v) => v > 0.01).reduce((m, v) => Math.min(m, v), 1e9);

  if (hitPiece && bestT <= minWallT) {
    const endX = striker.x + dx * bestT;
    const endY = striker.y + dy * bestT;
    const len = Math.hypot(hitPiece.x - endX, hitPiece.y - endY) || 1;
    const nx = (hitPiece.x - endX) / len;
    const ny = (hitPiece.y - endY) / len;
    const dot = dx * nx + dy * ny;
    const tx = dx - dot * nx;
    const ty = dy - dot * ny;
    const tLen = Math.hypot(tx, ty);
    return {
      endX,
      endY,
      hitKind: hitPiece.kind,
      bounceX: tLen > 0.05 ? endX + (tx / tLen) * 58 : null,
      bounceY: tLen > 0.05 ? endY + (ty / tLen) * 58 : null,
      targetEndX: hitPiece.x + nx * 105,
      targetEndY: hitPiece.y + ny * 105,
    };
  }

  const finalT = Number.isFinite(minWallT) && minWallT < 1e8 ? minWallT : 240;
  return {
    endX: striker.x + dx * finalT,
    endY: striker.y + dy * finalT,
    hitKind: null,
    bounceX: null,
    bounceY: null,
    targetEndX: null,
    targetEndY: null,
  };
}
