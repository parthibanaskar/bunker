// Sea Battle rules. Pure: no server or database imports, so it can be unit tested.
import { z } from "zod/v4";

export const BOARD_SIZE = 8;
export const FLEET = [4, 3, 3, 2, 2] as const;

export interface SeaPlayer {
  ships: number[][];
  ready: boolean;
  // Cells this player has fired at on the opponent's board.
  shots: number[];
}

export interface SeaState {
  players: Record<string, SeaPlayer>;
  turn: string | null;
  winner: string | null;
}

export class SeaRuleError extends Error {}

const StoredState = z.object({
  players: z.record(z.string(), z.object({ ships: z.array(z.array(z.number())), ready: z.boolean(), shots: z.array(z.number()) })),
  turn: z.string().nullable(),
  winner: z.string().nullable(),
});

// Reads a game as it is stored, refusing anything that is not a Sea Battle board.
export function parseState(stored: unknown): SeaState {
  return StoredState.parse(stored);
}

export function randomFleet(rng: () => number = Math.random): number[][] {
  for (;;) {
    const taken = new Set<number>();
    const ships: number[][] = [];
    let ok = true;
    for (const length of FLEET) {
      let placed = false;
      for (let attempt = 0; attempt < 200 && !placed; attempt++) {
        const horizontal = rng() < 0.5;
        const x = Math.floor(rng() * (horizontal ? BOARD_SIZE - length + 1 : BOARD_SIZE));
        const y = Math.floor(rng() * (horizontal ? BOARD_SIZE : BOARD_SIZE - length + 1));
        const cells = Array.from({ length }, (_, i) => (horizontal ? y * BOARD_SIZE + x + i : (y + i) * BOARD_SIZE + x));
        if (cells.some((c) => taken.has(c))) continue;
        cells.forEach((c) => taken.add(c));
        ships.push(cells);
        placed = true;
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (ok) return ships;
  }
}

export function isValidFleet(ships: number[][]): boolean {
  if (ships.length !== FLEET.length) return false;
  const lengths = ships.map((s) => s.length).toSorted((a, b) => b - a);
  if (lengths.some((l, i) => l !== FLEET[i])) return false;
  const seen = new Set<number>();
  for (const ship of ships) {
    const sorted = ship.toSorted((a, b) => a - b);
    const first = sorted[0]!;
    const horizontal = sorted.every((c, i) => c === first + i) && Math.floor(first / BOARD_SIZE) === Math.floor(sorted[sorted.length - 1]! / BOARD_SIZE);
    const vertical = sorted.every((c, i) => c === first + i * BOARD_SIZE);
    if (!horizontal && !vertical) return false;
    for (const c of sorted) {
      if (!Number.isInteger(c) || c < 0 || c >= BOARD_SIZE * BOARD_SIZE || seen.has(c)) return false;
      seen.add(c);
    }
  }
  return true;
}

export function newGame(a: string, b: string, rng: () => number = Math.random): SeaState {
  return {
    players: {
      [a]: { ships: randomFleet(rng), ready: false, shots: [] },
      [b]: { ships: randomFleet(rng), ready: false, shots: [] },
    },
    turn: null,
    winner: null,
  };
}

export function opponentOf(state: SeaState, me: string): string {
  const other = Object.keys(state.players).find((id) => id !== me);
  if (!state.players[me] || !other) throw new SeaRuleError("You are not in this game");
  return other;
}

export function statusOf(state: SeaState): "setup" | "playing" | "finished" {
  if (state.winner) return "finished";
  return state.turn ? "playing" : "setup";
}

export function shuffle(state: SeaState, me: string, rng: () => number = Math.random): SeaState {
  const player = state.players[me];
  if (!player) throw new SeaRuleError("You are not in this game");
  if (player.ready) throw new SeaRuleError("Your fleet is already locked in");
  return { ...state, players: { ...state.players, [me]: { ...player, ships: randomFleet(rng) } } };
}

// `starter` takes the first shot once both fleets are locked in.
export function ready(state: SeaState, me: string, starter: string): SeaState {
  const other = opponentOf(state, me);
  const players = { ...state.players, [me]: { ...state.players[me]!, ready: true } };
  const both = players[other]!.ready;
  return { ...state, players, turn: both && !state.turn ? starter : state.turn };
}

export function fire(state: SeaState, me: string, cell: number): { state: SeaState; hit: boolean } {
  const other = opponentOf(state, me);
  if (state.winner) throw new SeaRuleError("This game is over");
  if (!state.turn) throw new SeaRuleError("Both fleets must be locked in first");
  if (state.turn !== me) throw new SeaRuleError("It is not your turn");
  if (!Number.isInteger(cell) || cell < 0 || cell >= BOARD_SIZE * BOARD_SIZE) throw new SeaRuleError("That square is off the board");
  const mine = state.players[me]!;
  if (mine.shots.includes(cell)) throw new SeaRuleError("You already fired there");
  const shots = [...mine.shots, cell];
  const targets = state.players[other]!.ships.flat();
  const hit = targets.includes(cell);
  const won = targets.every((c) => shots.includes(c));
  return {
    hit,
    state: {
      players: { ...state.players, [me]: { ...mine, shots } },
      // A hit earns another shot; a miss hands the turn over.
      turn: won ? null : hit ? me : other,
      winner: won ? me : null,
    },
  };
}

export function viewFor(state: SeaState, me: string) {
  const other = opponentOf(state, me);
  const mine = state.players[me]!;
  const theirs = state.players[other]!;
  const theirCells = theirs.ships.flat();
  return {
    status: statusOf(state),
    myTurn: state.turn === me,
    won: state.winner ? state.winner === me : null,
    me: { ready: mine.ready, ships: mine.ships, incoming: theirs.shots },
    them: {
      ready: theirs.ready,
      shots: mine.shots.map((cell) => ({ cell, hit: theirCells.includes(cell) })),
      // Only ships that are fully sunk are revealed, or the whole fleet once the game is over.
      sunk: theirs.ships.filter((ship) => state.winner !== null || ship.every((c) => mine.shots.includes(c))),
      remaining: theirs.ships.filter((ship) => !ship.every((c) => mine.shots.includes(c))).length,
    },
  };
}
