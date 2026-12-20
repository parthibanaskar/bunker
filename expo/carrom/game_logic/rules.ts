import { CARROM_BOARD_SPEC } from "../config/theme";
import type { CarromPieceKind } from "./board";
import type { SimCarromPiece } from "../physics/engine";

export type CarromMode = "singles" | "doubles";
export type CarromTeam = "white" | "black";
export type QueenStatus = "open" | "needsCover" | "covered";

export interface CarromSeatPlayer {
  index: number;
  name: string;
  avatar: string;
  team: CarromTeam;
  isBot: boolean;
  /** Which rail owns this player's baseline: bottom, top, left, right. */
  seatSide: "bottom" | "top" | "left" | "right";
}

export interface CarromMatchState {
  mode: CarromMode;
  targetMatchScore: number;
  boardNumber: number;
  players: CarromSeatPlayer[];
  currentTurn: number;
  teamScores: { white: number; black: number };
  pocketedCounts: { white: number; black: number };
  owedReturns: { white: number; black: number };
  queenStatus: QueenStatus;
  queenTeam: CarromTeam | null;
  phase: "playing" | "boardEnd" | "matchEnd";
  boardWinnerTeam: CarromTeam | null;
  boardPointsEarned: number;
  banner: string;
}

export function createCarromMatchState(options?: {
  mode?: CarromMode;
  targetScore?: number;
  carryScores?: { white: number; black: number };
  boardNumber?: number;
}): CarromMatchState {
  const mode = options?.mode ?? "singles";
  const players: CarromSeatPlayer[] =
    mode === "doubles"
      ? [
          { index: 0, name: "You", avatar: "⚪", team: "white", isBot: false, seatSide: "bottom" },
          { index: 1, name: "Rival West", avatar: "⚫", team: "black", isBot: true, seatSide: "left" },
          { index: 2, name: "Partner Bot", avatar: "🤍", team: "white", isBot: true, seatSide: "top" },
          { index: 3, name: "Rival East", avatar: "🕶️", team: "black", isBot: true, seatSide: "right" },
        ]
      : [
          { index: 0, name: "You", avatar: "⚪", team: "white", isBot: false, seatSide: "bottom" },
          { index: 1, name: "Carrom Bot", avatar: "⚫", team: "black", isBot: true, seatSide: "top" },
        ];

  return {
    mode,
    targetMatchScore: options?.targetScore ?? 25,
    boardNumber: options?.boardNumber ?? 1,
    players,
    currentTurn: 0,
    teamScores: options?.carryScores ? { ...options.carryScores } : { white: 0, black: 0 },
    pocketedCounts: { white: 0, black: 0 },
    owedReturns: { white: 0, black: 0 },
    queenStatus: "open",
    queenTeam: null,
    phase: "playing",
    boardWinnerTeam: null,
    boardPointsEarned: 0,
    banner: "Place striker on your baseline & flick to break",
  };
}

/** Converts normalized baseline position t in [-1, 1] into board coordinates for the active seat. */
export function baselineSpotForSeat(
  side: CarromSeatPlayer["seatSide"],
  t: number,
): { x: number; y: number; defaultAngle: number } {
  const { size, center, baselineOffset, baselineHalfSpan } = CARROM_BOARD_SPEC;
  const clamped = Math.max(-1, Math.min(1, t));
  const span = clamped * baselineHalfSpan;

  switch (side) {
    case "bottom":
      return { x: center + span, y: size - baselineOffset, defaultAngle: -Math.PI * 0.5 };
    case "top":
      return { x: center + span, y: baselineOffset, defaultAngle: Math.PI * 0.5 };
    case "left":
      return { x: baselineOffset, y: center + span, defaultAngle: 0 };
    case "right":
      return { x: size - baselineOffset, y: center + span, defaultAngle: Math.PI };
  }
}

export function isStrikerPlacementValid(
  pieces: readonly SimCarromPiece[],
  x: number,
  y: number,
): boolean {
  const r = CARROM_BOARD_SPEC.strikerRadius;
  for (const p of pieces) {
    if (p.pocketed || p.kind === "striker") continue;
    if (Math.hypot(p.x - x, p.y - y) < p.r + r + 1) return false;
  }
  return true;
}

export function findOpenBaselineSpot(
  pieces: readonly SimCarromPiece[],
  side: CarromSeatPlayer["seatSide"],
  preferredT = 0,
): { t: number; x: number; y: number; defaultAngle: number } {
  const first = baselineSpotForSeat(side, preferredT);
  if (isStrikerPlacementValid(pieces, first.x, first.y)) {
    return { t: preferredT, ...first };
  }
  for (let delta = 0.08; delta <= 1.01; delta += 0.08) {
    for (const dir of [-1, 1]) {
      const candT = Math.max(-1, Math.min(1, preferredT + dir * delta));
      const pos = baselineSpotForSeat(side, candT);
      if (isStrikerPlacementValid(pieces, pos.x, pos.y)) {
        return { t: candT, ...pos };
      }
    }
  }
  return { t: 0, ...first };
}

export interface TurnResolutionResult {
  nextMatch: CarromMatchState;
  returnKinds: CarromPieceKind[];
  popupText: string | null;
  foul: boolean;
  queenJustPocketed: boolean;
}

/**
 * Pure Carrom turn resolution after all discs come to rest:
 * enforces Queen cover, striker foul returns, early last-piece rule, singles/doubles rotation & 25-pt match scoring.
 */
export function resolveCarromTurn(
  match: CarromMatchState,
  pieces: readonly SimCarromPiece[],
  pocketedThisShot: readonly CarromPieceKind[],
): TurnResolutionResult {
  if (match.phase !== "playing") {
    return { nextMatch: match, returnKinds: [], popupText: null, foul: false, queenJustPocketed: false };
  }

  const shooter = match.players[match.currentTurn]!;
  const team = shooter.team;
  const opp: CarromTeam = team === "white" ? "black" : "white";

  const whitePots = pocketedThisShot.filter((k) => k === "white").length;
  const blackPots = pocketedThisShot.filter((k) => k === "black").length;
  const queenPotted = pocketedThisShot.includes("queen");
  const strikerFoul = pocketedThisShot.includes("striker");

  const ownPots = team === "white" ? whitePots : blackPots;
  const oppPots = team === "white" ? blackPots : whitePots;

  const pocketedCounts = {
    white: match.pocketedCounts.white + whitePots,
    black: match.pocketedCounts.black + blackPots,
  };
  const owedReturns = { ...match.owedReturns };
  const returnKinds: CarromPieceKind[] = [];
  let queenStatus: QueenStatus = match.queenStatus;
  let queenTeam: CarromTeam | null = match.queenTeam;
  let banner = "";
  let popupText: string | null = null;
  let continueTurn = false;

  // Fulfill any previously owed return coin first if active player pocketed one of their own.
  let netOwnPotsForBonus = ownPots;
  if (owedReturns[team] > 0 && pocketedCounts[team] > 0) {
    const pay = Math.min(owedReturns[team], pocketedCounts[team]);
    owedReturns[team] -= pay;
    pocketedCounts[team] -= pay;
    for (let i = 0; i < pay; i++) returnKinds.push(team);
  }

  // Striker foul handling (+1 own piece returned to center or owed if none yet).
  if (strikerFoul) {
    if (pocketedCounts[team] > 0) {
      pocketedCounts[team] -= 1;
      returnKinds.push(team);
      banner = `${shooter.name} fouled (striker pocketed) — 1 piece returned`;
    } else {
      owedReturns[team] += 1;
      banner = `${shooter.name} fouled — 1 piece owed to center`;
    }
    popupText = "FOUL!";
  }

  // Queen logic: needs immediate same-turn or very-next-turn own-piece cover.
  if (queenPotted) {
    if (strikerFoul) {
      queenStatus = "open";
      queenTeam = null;
      returnKinds.push("queen");
    } else if (ownPots > 0) {
      queenStatus = "covered";
      queenTeam = team;
      continueTurn = true;
      popupText = "+3 QUEEN!";
      banner = `${shooter.name} pocketed & covered the Queen!`;
    } else {
      queenStatus = "needsCover";
      queenTeam = team;
      continueTurn = true;
      popupText = "COVER IT!";
      banner = `${shooter.name} pocketed the Queen — pocket an own piece next to cover!`;
    }
  } else if (match.queenStatus === "needsCover" && match.queenTeam === team) {
    if (!strikerFoul && ownPots > 0) {
      queenStatus = "covered";
      queenTeam = team;
      continueTurn = true;
      popupText = "COVERED +3!";
      banner = `${shooter.name} covered the Queen cleanly!`;
    } else {
      queenStatus = "open";
      queenTeam = null;
      returnKinds.push("queen");
      if (!strikerFoul) {
        banner = `Failed to cover — Queen returns to center`;
      }
    }
  }

  // Check pieces left on board after accounting for any returns we already queued.
  const whiteLeftOnBoard = pieces.filter((p) => !p.pocketed && p.kind === "white").length + returnKinds.filter((k) => k === "white").length;
  const blackLeftOnBoard = pieces.filter((p) => !p.pocketed && p.kind === "black").length + returnKinds.filter((k) => k === "black").length;

  // Guard: cannot sink last own coin before Queen is pocketed & covered.
  const myLeft = team === "white" ? whiteLeftOnBoard : blackLeftOnBoard;
  if (myLeft === 0 && queenStatus === "open" && pocketedCounts[team] > 0) {
    pocketedCounts[team] -= 1;
    returnKinds.push(team);
    continueTurn = false;
    banner = "Queen is still open — last piece returned to center!";
  }

  // Final recompute of pieces remaining after any last-piece return.
  const finalWhiteLeft = pieces.filter((p) => !p.pocketed && p.kind === "white").length + returnKinds.filter((k) => k === "white").length;
  const finalBlackLeft = pieces.filter((p) => !p.pocketed && p.kind === "black").length + returnKinds.filter((k) => k === "black").length;

  // Check board end condition: one team cleared all pieces AND Queen is covered!
  let finishedTeam: CarromTeam | null = null;
  if (queenStatus === "covered") {
    if (finalWhiteLeft === 0) finishedTeam = "white";
    else if (finalBlackLeft === 0) finishedTeam = "black";
  }

  if (finishedTeam) {
    const oppRemaining = finishedTeam === "white" ? finalBlackLeft : finalWhiteLeft;
    const queenBonus = queenTeam === finishedTeam ? 3 : 0;
    const points = oppRemaining + queenBonus;
    const teamScores = {
      ...match.teamScores,
      [finishedTeam]: match.teamScores[finishedTeam] + points,
    };
    const matchOver = teamScores[finishedTeam] >= match.targetMatchScore;
    return {
      nextMatch: {
        ...match,
        teamScores,
        pocketedCounts,
        owedReturns,
        queenStatus,
        queenTeam,
        phase: matchOver ? "matchEnd" : "boardEnd",
        boardWinnerTeam: finishedTeam,
        boardPointsEarned: points,
        banner: `${finishedTeam.toUpperCase()} wins board ${match.boardNumber} (+${points} pts)!`,
      },
      returnKinds,
      popupText: `+${points} BOARD!`,
      foul: false,
      queenJustPocketed: queenPotted,
    };
  }

  if (!strikerFoul && netOwnPotsForBonus > 0 && !queenPotted && !(match.queenStatus === "needsCover" && match.queenTeam === team)) {
    continueTurn = true;
    popupText = popupText ?? `+${netOwnPotsForBonus}`;
    banner = `${shooter.name} pocketed ${netOwnPotsForBonus} — shoot again!`;
  }

  const nextTurn = continueTurn ? match.currentTurn : (match.currentTurn + 1) % match.players.length;
  if (!banner) {
    const nextP = match.players[nextTurn]!;
    banner = oppPots > 0
      ? `${shooter.name} pocketed ${opp}'s piece — ${nextP.name}'s turn`
      : `${nextP.name}'s turn`;
  }

  return {
    nextMatch: {
      ...match,
      currentTurn: nextTurn,
      pocketedCounts,
      owedReturns,
      queenStatus,
      queenTeam,
      banner,
    },
    returnKinds,
    popupText,
    foul: strikerFoul,
    queenJustPocketed: queenPotted && !strikerFoul,
  };
}
