import { POOL_TABLE_SPEC } from "./theme";

export interface PoolPhysicsConfig {
  fixedHz: number;
  slidingFriction: number;
  rollingFriction: number;
  restitutionBall: number;
  throwFactor: number;
  restitutionRail: number;
  railSpinFactor: number;
  topSpinStrength: number;
  backSpinStrength: number;
  sideSpinStrength: number;
  spinDecay: number;
  stopSpeed: number;
  maxShotSpeed: number;
  powerCurveExp: number;
  pocketCaptureScale: number;
  jawRattleRestitution: number;
}

/** Single tunable physics configuration for 8-Ball Pool (all feel values in one file). */
export const DEFAULT_POOL_PHYSICS_CONFIG: PoolPhysicsConfig = {
  fixedHz: 120,
  slidingFriction: 2.9,
  rollingFriction: 0.56,
  restitutionBall: 0.94,
  throwFactor: 0.04,
  restitutionRail: 0.8,
  railSpinFactor: 0.14,
  topSpinStrength: 0.82,
  backSpinStrength: 0.88,
  sideSpinStrength: 0.65,
  spinDecay: 0.985,
  stopSpeed: 2.4,
  maxShotSpeed: 1080,
  powerCurveExp: 1.4,
  pocketCaptureScale: 1.08,
  jawRattleRestitution: 0.55,
};

export function getPoolBounds() {
  const { viewWidth, viewHeight, railThickness, ballRadius } = POOL_TABLE_SPEC;
  return {
    minX: railThickness + ballRadius,
    maxX: viewWidth - railThickness - ballRadius,
    minY: railThickness + ballRadius,
    maxY: viewHeight - railThickness - ballRadius,
  };
}
