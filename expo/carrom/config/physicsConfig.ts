import { CARROM_BOARD_SPEC } from "./theme";

export interface CarromPhysicsConfig {
  fixedHz: number;
  surfaceFriction: number;
  restitutionPiece: number;
  restitutionWall: number;
  strikerMass: number;
  pieceMass: number;
  pocketCaptureScale: number;
  rimPullStrength: number;
  stopSpeed: number;
  minFlickSpeed: number;
  maxFlickSpeed: number;
  powerCurveExp: number;
}

/** Single tunable physics configuration for powdered Carrom feel. */
export const DEFAULT_CARROM_PHYSICS_CONFIG: CarromPhysicsConfig = {
  fixedHz: 120,
  surfaceFriction: 0.84,
  restitutionPiece: 0.90,
  restitutionWall: 0.82,
  strikerMass: 2.35,
  pieceMass: 1.0,
  pocketCaptureScale: 1.12,
  rimPullStrength: 105,
  stopSpeed: 4.5,
  minFlickSpeed: 115,
  maxFlickSpeed: 940,
  powerCurveExp: 1.32,
};

export function getCarromPlayBounds() {
  const { size, frameWidth } = CARROM_BOARD_SPEC;
  return {
    min: frameWidth,
    max: size - frameWidth,
  };
}
