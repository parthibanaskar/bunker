import type { ShotTelemetry, SimPoolBall } from "../physics/engine";
import { createInitialPoolRack } from "./rack";
import { getPoolBounds } from "../config/physicsConfig";
import { POOL_TABLE_SPEC } from "../config/theme";

export type AssignedGroup = "solids" | "stripes" | null;

export interface PoolPlayerState {
  id: string;
  name: string;
  avatar: string;
  isBot: boolean;
  group: AssignedGroup;
  pocketedIds: number[];
  fouls: number;
  longestShotPx: number;
}

export interface PoolMatchState {
  players: [PoolPlayerState, PoolPlayerState];
  currentTurn: 0 | 1;
  isBreak: boolean;
  tableOpen: boolean;
  ballInHand: boolean;
  calledPocketId: string | null;
  phase: "playing" | "gameOver";
  winner: 0 | 1 | null;
  winReason: string | null;
  banner: string;
  shotCount: number;
}

export function createPoolMatchState(options?: {
  p1Name?: string;
  p2Name?: string;
  p2IsBot?: boolean;
}): PoolMatchState {
  return {
    players: [
      {
        id: "p1",
        name: options?.p1Name ?? "You",
        avatar: "🎱",
        isBot: false,
        group: null,
        pocketedIds: [],
        fouls: 0,
        longestShotPx: 0,
      },
      {
        id: "p2",
        name: options?.p2Name ?? "Cue Bot",
        avatar: "🤖",
        isBot: options?.p2IsBot ?? true,
        group: null,
        pocketedIds: [],
        fouls: 0,
        longestShotPx: 0,
      },
    ],
    currentTurn: 0,
    isBreak: true,
    tableOpen: true,
    ballInHand: false,
    calledPocketId: null,
    phase: "playing",
    winner: null,
    winReason: null,
    banner: "Break Shot — Sink a ball cleanly",
    shotCount: 0,
  };
}

export function playerOwnsBall(group: AssignedGroup, ballId: number): boolean {
  if (ballId === 0 || ballId === 8) return false;
  if (group === null) return true;
  return group === "solids" ? ballId <= 7 : ballId >= 9;
}

export function remainingInGroup(balls: readonly SimPoolBall[], group: AssignedGroup): number {
  if (group === null) return 7;
  return balls.filter((b) => !b.pocketed && playerOwnsBall(group, b.id)).length;
}

export function isOnEightBall(balls: readonly SimPoolBall[], player: PoolPlayerState): boolean {
  return player.group !== null && remainingInGroup(balls, player.group) === 0;
}

/** Returns true if hitting `targetId` first on the current shot is legal (no wrong-group / early-8 foul). */
export function isLegalFirstHit(
  match: PoolMatchState,
  balls: readonly SimPoolBall[],
  targetId: number,
): boolean {
  if (targetId <= 0) return false;
  if (match.isBreak) return true;
  const shooter = match.players[match.currentTurn];
  if (isOnEightBall(balls, shooter)) return targetId === 8;
  if (!match.tableOpen && shooter.group !== null) {
    return playerOwnsBall(shooter.group, targetId);
  }
  return targetId !== 8;
}

/** Validates cue ball drop spot for ball-in-hand (no overlaps, behind head string optional on break). */
export function isValidCuePlacement(
  balls: readonly SimPoolBall[],
  x: number,
  y: number,
): boolean {
  const bounds = getPoolBounds();
  if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) return false;
  const minDist = POOL_TABLE_SPEC.ballRadius * 2.02;
  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    if (Math.hypot(x - b.x, y - b.y) < minDist) return false;
  }
  return true;
}

export function findOpenCueSpot(balls: readonly SimPoolBall[]): { x: number; y: number } {
  const { headStringX, centerY } = POOL_TABLE_SPEC;
  const candidates = [
    { x: headStringX - 42, y: centerY },
    { x: headStringX - 42, y: centerY - 60 },
    { x: headStringX - 42, y: centerY + 60 },
    { x: headStringX + 40, y: centerY },
  ];
  for (const pt of candidates) {
    if (isValidCuePlacement(balls, pt.x, pt.y)) return pt;
  }
  const bounds = getPoolBounds();
  for (let gx = bounds.minX + 10; gx <= bounds.maxX - 10; gx += 34) {
    for (let gy = bounds.minY + 10; gy <= bounds.maxY - 10; gy += 34) {
      if (isValidCuePlacement(balls, gx, gy)) return { x: gx, y: gy };
    }
  }
  return { x: headStringX - 42, y: centerY };
}

/** Applies official 8-Ball rules after all balls come to rest following a shot. */
export function resolvePoolTurn(
  match: PoolMatchState,
  balls: readonly SimPoolBall[],
  telemetry: ShotTelemetry,
  shotDistancePx: number = 0,
): { nextMatch: PoolMatchState; respottedCue: boolean; respottedIds: number[] } {
  if (match.phase === "gameOver") {
    return { nextMatch: match, respottedCue: false, respottedIds: [] };
  }

  const shooterIdx = match.currentTurn;
  const otherIdx: 0 | 1 = shooterIdx === 0 ? 1 : 0;
  const p0: PoolPlayerState = { ...match.players[0], pocketedIds: [...match.players[0].pocketedIds] };
  const p1: PoolPlayerState = { ...match.players[1], pocketedIds: [...match.players[1].pocketedIds] };
  const nextPlayers: [PoolPlayerState, PoolPlayerState] = [p0, p1];
  const shooter = nextPlayers[shooterIdx];
  const other = nextPlayers[otherIdx];

  const scratch = telemetry.pocketedIds.includes(0);
  const eightPocket = balls.find((b) => b.id === 8)?.pocketId ?? null;
  const eightPotted = telemetry.pocketedIds.includes(8);
  const objectPots = telemetry.pocketedIds.filter((id) => id !== 0 && id !== 8);
  const hadOwnBeforeShot = shooter.group === null ? 7 : balls.filter((b) => (!b.pocketed || objectPots.includes(b.id)) && playerOwnsBall(shooter.group, b.id)).length;
  const onEight = shooter.group !== null && hadOwnBeforeShot === 0;

  // Foul determination
  let foulReason: string | null = null;
  if (scratch) {
    foulReason = "Scratch — Cue ball pocketed";
  } else if (telemetry.firstHitId === null) {
    foulReason = "Foul — No object ball struck";
  } else if (!match.isBreak) {
    if (onEight) {
      if (telemetry.firstHitId !== 8) {
        foulReason = "Foul — Must hit the 8-ball first";
      }
    } else if (!match.tableOpen && shooter.group) {
      if (telemetry.firstHitId === 8 || !playerOwnsBall(shooter.group, telemetry.firstHitId)) {
        foulReason = "Foul — Wrong group struck first";
      }
    } else if (telemetry.firstHitId === 8) {
      foulReason = "Foul — 8-ball hit first on open table";
    }
    if (!foulReason && !telemetry.railAfterContact && telemetry.pocketedIds.length === 0) {
      foulReason = "Foul — No rail hit after contact";
    }
  } else {
    // Break shot: must either pocket a ball cleanly or drive 4+ rails
    if (telemetry.pocketedIds.length === 0 && telemetry.railTouches < 4) {
      foulReason = "Illegal break — Fewer than 4 rails reached";
    }
  }

  // Record pocketed object balls cleanly on their owner's tray
  for (const id of objectPots) {
    if (shooter.group === null) {
      shooter.pocketedIds.push(id);
    } else if (playerOwnsBall(shooter.group, id)) {
      shooter.pocketedIds.push(id);
    } else {
      other.pocketedIds.push(id);
    }
  }

  if (!foulReason && objectPots.length > 0 && shotDistancePx > shooter.longestShotPx) {
    shooter.longestShotPx = Math.round(shotDistancePx);
  }

  // 8-ball win/loss resolution
  if (eightPotted) {
    if (match.isBreak) {
      // Sinking 8 on break without fouling wins; scratching on 8-ball break loses.
      const winner: 0 | 1 = foulReason ? otherIdx : shooterIdx;
      return {
        nextMatch: {
          ...match,
          players: nextPlayers,
          phase: "gameOver",
          winner,
          calledPocketId: null,
          isBreak: false,
          ballInHand: false,
          winReason: foulReason ? `${shooter.name} scratched on the 8-ball break` : `${shooter.name} sank the 8-ball on the break!`,
          banner: `${nextPlayers[winner].name} wins!`,
          shotCount: match.shotCount + 1,
        },
        respottedCue: scratch,
        respottedIds: [],
      };
    }

    const wrongPocket = Boolean(match.calledPocketId && eightPocket && match.calledPocketId !== eightPocket);
    if (!onEight || foulReason || wrongPocket) {
      const reason = !onEight
        ? `${shooter.name} pocketed the 8-ball early`
        : wrongPocket
          ? `${shooter.name} sank the 8-ball in the wrong pocket`
          : `${shooter.name} fouled while pocketing the 8-ball`;
      return {
        nextMatch: {
          ...match,
          players: nextPlayers,
          phase: "gameOver",
          winner: otherIdx,
          calledPocketId: null,
          isBreak: false,
          ballInHand: false,
          winReason: reason,
          banner: `${other.name} wins!`,
          shotCount: match.shotCount + 1,
        },
        respottedCue: scratch,
        respottedIds: [],
      };
    }

    return {
      nextMatch: {
        ...match,
        players: nextPlayers,
        phase: "gameOver",
        winner: shooterIdx,
        calledPocketId: null,
        isBreak: false,
        ballInHand: false,
        winReason: `${shooter.name} legally pocketed the 8-ball!`,
        banner: `${shooter.name} wins the rack!`,
        shotCount: match.shotCount + 1,
      },
      respottedCue: false,
      respottedIds: [],
    };
  }

  // Group assignment after open-table legal pot (never assigned on break shot)
  let nextOpen = match.tableOpen;
  if (!match.isBreak && match.tableOpen && !foulReason && objectPots.length > 0) {
    const firstNonCue = objectPots[0]!;
    const pickedGroup: "solids" | "stripes" = firstNonCue <= 7 ? "solids" : "stripes";
    shooter.group = pickedGroup;
    other.group = pickedGroup === "solids" ? "stripes" : "solids";
    nextOpen = false;
  }

  if (foulReason) {
    shooter.fouls += 1;
    return {
      nextMatch: {
        ...match,
        players: nextPlayers,
        currentTurn: otherIdx,
        isBreak: false,
        tableOpen: nextOpen,
        ballInHand: true,
        calledPocketId: null,
        banner: `${foulReason} • Ball in hand for ${other.name}`,
        shotCount: match.shotCount + 1,
      },
      respottedCue: scratch,
      respottedIds: [],
    };
  }

  const keepTurn =
    match.isBreak
      ? objectPots.length > 0
      : shooter.group === null
        ? objectPots.length > 0
        : objectPots.some((id) => playerOwnsBall(shooter.group, id));

  const nextTurn = keepTurn ? shooterIdx : otherIdx;
  const activePlayer = nextPlayers[nextTurn];
  const needsCall = isOnEightBall(balls, activePlayer);

  return {
    nextMatch: {
      ...match,
      players: nextPlayers,
      currentTurn: nextTurn,
      isBreak: false,
      tableOpen: nextOpen,
      ballInHand: false,
      calledPocketId: null,
      banner: keepTurn
        ? `${shooter.name} continues${needsCall ? " • Call pocket for 8-ball" : ""}`
        : `${activePlayer.name}'s turn${needsCall ? " • Call pocket for 8-ball" : ""}`,
      shotCount: match.shotCount + 1,
    },
    respottedCue: false,
    respottedIds: [],
  };
}

export { createInitialPoolRack };
