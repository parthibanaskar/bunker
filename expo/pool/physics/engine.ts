import { DEFAULT_POOL_PHYSICS_CONFIG, getPoolBounds, type PoolPhysicsConfig } from "../config/physicsConfig";
import { POOL_TABLE_SPEC } from "../config/theme";
import type { PoolBall, PoolPocket } from "../game_logic/rack";

export interface SimPoolBall extends PoolBall {
  spinX: number;
  spinY: number;
  /** World-space follow (+along shot) / draw (-against shot) surface spin offset (px/s). */
  spinVx: number;
  spinVy: number;
  rollPhase: number;
  dropScale: number;
  pocketId: string | null;
}

export interface ShotTelemetry {
  firstHitId: number | null;
  railAfterContact: boolean;
  railTouches: number;
  pocketedIds: number[];
  maxImpact: number;
}

export interface PoolSimEvent {
  kind: "ball" | "rail" | "pocket";
  x: number;
  y: number;
  strength: number;
  ballId: number;
  pocketId?: string;
}

export interface AimGuideResult {
  endX: number;
  endY: number;
  hitBallId: number | null;
  objectEndX: number | null;
  objectEndY: number | null;
  cueDeflectX: number | null;
  cueDeflectY: number | null;
}

export function toSimBalls(balls: readonly PoolBall[]): SimPoolBall[] {
  return balls.map((b) => ({
    ...b,
    spinX: 0,
    spinY: 0,
    spinVx: 0,
    spinVy: 0,
    rollPhase: 0,
    dropScale: b.pocketed ? 0 : 1,
    pocketId: null,
  }));
}

export function anyPoolBallMoving(balls: readonly SimPoolBall[]): boolean {
  for (const b of balls) {
    if (b.pocketed) continue;
    if (b.vx !== 0 || b.vy !== 0) return true;
  }
  return false;
}

export function createShotTelemetry(): ShotTelemetry {
  return {
    firstHitId: null,
    railAfterContact: false,
    railTouches: 0,
    pocketedIds: [],
    maxImpact: 0,
  };
}

/** Applies cue strike velocity + English (spinX left/right, spinY +top/-back) to the cue ball. */
export function strikeCueBall(
  balls: SimPoolBall[],
  angleRad: number,
  power01: number,
  spinX: number,
  spinY: number,
  cfg: PoolPhysicsConfig = DEFAULT_POOL_PHYSICS_CONFIG,
): number {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) return 0;
  const clampedP = Math.max(0.04, Math.min(1, power01));
  const speed = Math.pow(clampedP, cfg.powerCurveExp) * cfg.maxShotSpeed;
  const cx = Math.cos(angleRad);
  const sy = Math.sin(angleRad);
  const clampedX = Math.max(-1, Math.min(1, spinX));
  const clampedY = Math.max(-1, Math.min(1, spinY));
  cue.vx = cx * speed;
  cue.vy = sy * speed;
  cue.spinX = clampedX;
  cue.spinY = clampedY;
  const factor = clampedY >= 0 ? cfg.topSpinStrength : cfg.backSpinStrength;
  cue.spinVx = cx * clampedY * speed * factor;
  cue.spinVy = sy * clampedY * speed * factor;
  return speed;
}

function isNearPocketOpening(x: number, y: number, pockets: readonly PoolPocket[]): boolean {
  for (const p of pockets) {
    const dx = x - p.x;
    const dy = y - p.y;
    const jawR = p.r * 1.15;
    if (dx * dx + dy * dy < jawR * jawR) return true;
  }
  return false;
}

/** Single deterministic 120 Hz fixed-timestep integration sub-step (no per-frame allocations). */
export function stepPoolSubstep(
  balls: SimPoolBall[],
  pockets: readonly PoolPocket[],
  dt: number,
  cfg: PoolPhysicsConfig,
  telemetry: ShotTelemetry,
  eventsOut: PoolSimEvent[],
): void {
  const bounds = getPoolBounds();
  const r = POOL_TABLE_SPEC.ballRadius;
  const minDist = r * 2;
  const minDistSq = minDist * minDist;

  // 1. Integrate motion, sliding/rolling friction, spin transfer, and pocket jaw checks.
  for (const b of balls) {
    if (b.pocketed) {
      if (b.dropScale > 0) b.dropScale = Math.max(0, b.dropScale - dt * 6);
      continue;
    }

    // World-space follow/draw cloth bite transfers excess spin into velocity, transitioning from sliding to rolling.
    const spinMag = Math.hypot(b.spinVx, b.spinVy);
    if (spinMag > 1) {
      const bite = cfg.slidingFriction * 155 * dt;
      const pull = Math.min(spinMag, bite);
      const sxDir = b.spinVx / spinMag;
      const syDir = b.spinVy / spinMag;
      b.vx += sxDir * pull * 0.55;
      b.vy += syDir * pull * 0.55;
      b.spinVx -= sxDir * pull * 0.62;
      b.spinVy -= syDir * pull * 0.62;
    } else {
      b.spinVx = 0;
      b.spinVy = 0;
    }

    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 0.001) {
      const dirX = b.vx / speed;
      const dirY = b.vy / speed;

      // Subtle swerve from heavy English under sliding cloth friction.
      if (Math.abs(b.spinX) > 0.05 && speed > 140) {
        const perpX = -dirY;
        const perpY = dirX;
        const swerve = b.spinX * cfg.sideSpinStrength * 28 * dt;
        b.vx += perpX * swerve;
        b.vy += perpY * swerve;
      }

      const nextSpeed = Math.hypot(b.vx, b.vy);
      const isSliding = spinMag > 18 || Math.abs(b.spinX) > 0.14;
      const decel = (isSliding ? cfg.slidingFriction : cfg.rollingFriction) * 185 * dt;
      const reduced = Math.max(0, nextSpeed - decel);

      if (reduced <= cfg.stopSpeed && spinMag < 10) {
        b.vx = 0;
        b.vy = 0;
        b.spinX = 0;
        b.spinY = 0;
        b.spinVx = 0;
        b.spinVy = 0;
      } else if (nextSpeed > 0.001) {
        const ratio = reduced / nextSpeed;
        b.vx *= ratio;
        b.vy *= ratio;
        b.rollPhase += (reduced * dt) / r;
      }
    }

    b.spinX *= Math.pow(cfg.spinDecay, dt * 60);
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // 2. Check pocket capture + subtle jaw pull assist.
    for (const p of pockets) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const dist = Math.hypot(dx, dy);
      const captureR = p.r * cfg.pocketCaptureScale;
      if (dist < captureR) {
        b.pocketed = true;
        b.vx = 0;
        b.vy = 0;
        b.spinX = 0;
        b.spinY = 0;
        b.spinVx = 0;
        b.spinVy = 0;
        b.pocketId = p.id;
        b.dropScale = 1;
        b.x = p.x;
        b.y = p.y;
        telemetry.pocketedIds.push(b.id);
        eventsOut.push({ kind: "pocket", x: p.x, y: p.y, strength: Math.min(1, speed / 500 + 0.3), ballId: b.id, pocketId: p.id });
        break;
      }
      if (dist < captureR + 7 && speed > 4) {
        b.vx += (dx / (dist || 1)) * 65 * dt;
        b.vy += (dy / (dist || 1)) * 65 * dt;
      }
    }
    if (b.pocketed) continue;

    // 3. Rail cushions (skip inside pocket mouth openings so balls drop into corners smoothly).
    if (!isNearPocketOpening(b.x, b.y, pockets)) {
      let hitRail = false;
      let railStrength = 0;

      if (b.x < bounds.minX) {
        b.x = bounds.minX;
        railStrength = Math.abs(b.vx) / cfg.maxShotSpeed;
        b.vx = Math.abs(b.vx) * cfg.restitutionRail;
        b.vy += b.spinX * cfg.railSpinFactor * 220;
        b.spinX *= 0.45;
        hitRail = true;
      } else if (b.x > bounds.maxX) {
        b.x = bounds.maxX;
        railStrength = Math.abs(b.vx) / cfg.maxShotSpeed;
        b.vx = -Math.abs(b.vx) * cfg.restitutionRail;
        b.vy -= b.spinX * cfg.railSpinFactor * 220;
        b.spinX *= 0.45;
        hitRail = true;
      }

      if (b.y < bounds.minY) {
        b.y = bounds.minY;
        railStrength = Math.max(railStrength, Math.abs(b.vy) / cfg.maxShotSpeed);
        b.vy = Math.abs(b.vy) * cfg.restitutionRail;
        b.vx -= b.spinX * cfg.railSpinFactor * 220;
        b.spinX *= 0.45;
        hitRail = true;
      } else if (b.y > bounds.maxY) {
        b.y = bounds.maxY;
        railStrength = Math.max(railStrength, Math.abs(b.vy) / cfg.maxShotSpeed);
        b.vy = -Math.abs(b.vy) * cfg.restitutionRail;
        b.vx += b.spinX * cfg.railSpinFactor * 220;
        b.spinX *= 0.45;
        hitRail = true;
      }

      if (hitRail) {
        telemetry.railTouches += 1;
        if (telemetry.firstHitId !== null) {
          telemetry.railAfterContact = true;
        }
        telemetry.maxImpact = Math.max(telemetry.maxImpact, railStrength);
        if (railStrength > 0.03) {
          eventsOut.push({ kind: "rail", x: b.x, y: b.y, strength: Math.min(1, railStrength * 1.4), ballId: b.id });
        }
      }
    }
  }

  // 4. Ball-ball elastic collisions with throw and follow/draw retention.
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]!;
    if (a.pocketed) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]!;
      if (b.pocketed) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDistSq) continue;

      const dist = Math.sqrt(distSq) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;

      // Separate overlap symmetrically.
      const overlap = (minDist - dist) * 0.5;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      // Record first object ball struck by the cue ball.
      if (telemetry.firstHitId === null) {
        if (a.id === 0) telemetry.firstHitId = b.id;
        else if (b.id === 0) telemetry.firstHitId = a.id;
      }

      const rvx = a.vx - b.vx;
      const rvy = a.vy - b.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal <= 0) continue;

      const impulse = (1 + cfg.restitutionBall) * 0.5 * velAlongNormal;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;

      // Subtle collision-induced throw along contact tangent.
      const tx = -ny;
      const ty = nx;
      const tangentSpeed = rvx * tx + rvy * ty;
      const throwDelta = tangentSpeed * cfg.throwFactor;
      b.vx += tx * throwDelta;
      b.vy += ty * throwDelta;
      a.vx -= tx * throwDelta * 0.5;
      a.vy -= ty * throwDelta * 0.5;

      // Immediate cloth bite burst from remaining topspin/backspin upon heavy ball-ball impact.
      if (a.id === 0 && Math.hypot(a.spinVx, a.spinVy) > 5) {
        a.vx += a.spinVx * 0.42;
        a.vy += a.spinVy * 0.42;
        a.spinVx *= 0.35;
        a.spinVy *= 0.35;
      } else if (b.id === 0 && Math.hypot(b.spinVx, b.spinVy) > 5) {
        b.vx += b.spinVx * 0.42;
        b.vy += b.spinVy * 0.42;
        b.spinVx *= 0.35;
        b.spinVy *= 0.35;
      }

      const strength = Math.min(1, velAlongNormal / (cfg.maxShotSpeed * 0.72));
      telemetry.maxImpact = Math.max(telemetry.maxImpact, strength);
      if (strength > 0.025) {
        eventsOut.push({
          kind: "ball",
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          strength,
          ballId: a.id === 0 ? b.id : a.id,
        });
      }
    }
  }
}

/** Predicts the dotted aim ray, first contact point, target object ball direction, and cue deflection line. */
export function computePoolAimGuide(
  balls: readonly SimPoolBall[],
  angleRad: number,
): AimGuideResult | null {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) return null;

  const r = POOL_TABLE_SPEC.ballRadius;
  const bounds = getPoolBounds();
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);

  let bestT = 1e9;
  let hitBall: SimPoolBall | null = null;

  // Sweep circle of radius 2r against object ball centers.
  const combinedR = r * 2;
  const combinedRSq = combinedR * combinedR;
  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ox = cue.x - b.x;
    const oy = cue.y - b.y;
    const bCoef = ox * dx + oy * dy;
    const cCoef = ox * ox + oy * oy - combinedRSq;
    const disc = bCoef * bCoef - cCoef;
    if (disc < 0) continue;
    const t = -bCoef - Math.sqrt(disc);
    if (t > 0.01 && t < bestT) {
      bestT = t;
      hitBall = b;
    }
  }

  // Also intersect cushion boundaries cleanly.
  const wallTs: number[] = [];
  if (dx > 0.0001) wallTs.push((bounds.maxX - cue.x) / dx);
  if (dx < -0.0001) wallTs.push((bounds.minX - cue.x) / dx);
  if (dy > 0.0001) wallTs.push((bounds.maxY - cue.y) / dy);
  if (dy < -0.0001) wallTs.push((bounds.minY - cue.y) / dy);
  const minWallT = wallTs.filter((v) => v > 0.01).reduce((m, v) => Math.min(m, v), 1e9);

  if (hitBall && bestT <= minWallT) {
    const endX = cue.x + dx * bestT;
    const endY = cue.y + dy * bestT;
    const nx = (hitBall.x - endX) / (combinedR || 1);
    const ny = (hitBall.y - endY) / (combinedR || 1);
    const dot = dx * nx + dy * ny;
    const tx = dx - dot * nx;
    const ty = dy - dot * ny;
    const tLen = Math.hypot(tx, ty);
    return {
      endX,
      endY,
      hitBallId: hitBall.id,
      objectEndX: hitBall.x + nx * 115,
      objectEndY: hitBall.y + ny * 115,
      cueDeflectX: tLen > 0.08 ? endX + (tx / tLen) * 65 : null,
      cueDeflectY: tLen > 0.08 ? endY + (ty / tLen) * 65 : null,
    };
  }

  const finalT = Number.isFinite(minWallT) && minWallT < 1e8 ? minWallT : 240;
  return {
    endX: cue.x + dx * finalT,
    endY: cue.y + dy * finalT,
    hitBallId: null,
    objectEndX: null,
    objectEndY: null,
    cueDeflectX: null,
    cueDeflectY: null,
  };
}
