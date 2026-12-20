import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import { GameView } from "@/lib/api-schemas/bunker";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { toJson } from "@/lib/bunker.server";
import { fire, opponentOf, parseState, ready, SeaRuleError, shuffle, statusOf, viewFor, type SeaState } from "@/lib/seabattle";

type Row = { id: string; kind: string; state: Json; updated_at: string; created_by: string };

async function load(supabase: SupabaseClient<Database>, id: string): Promise<Row> {
  const { data, error } = await supabase.from("games").select("id, kind, state, updated_at, created_by").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw apiError(404, "Game not found");
  return data;
}

function toView(row: Row, state: SeaState, userId: string, updatedAt = row.updated_at) {
  return { id: row.id, kind: row.kind, ...viewFor(state, userId), updatedAt: new Date(updatedAt).toISOString() };
}

// Applies one move; the updated_at match makes two moves racing each other fail cleanly instead of overwriting.
async function apply(supabase: SupabaseClient<Database>, row: Row, userId: string, move: (state: SeaState) => SeaState) {
  let next: SeaState;
  try {
    next = move(parseState(row.state));
  } catch (e) {
    if (e instanceof SeaRuleError) throw apiError(409, e.message);
    throw e;
  }
  const updatedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("games")
    .update({ state: toJson(next), status: statusOf(next), updated_at: updatedAt })
    .eq("id", row.id)
    .eq("updated_at", row.updated_at)
    .select("id");
  if (error) throw error;
  if (!data.length) throw apiError(409, "The board just changed, try again");
  return toView(row, next, userId, updatedAt);
}

export const Route = createFileRoute("/api/public/game")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getGame",
        input: z.object({ id: z.uuid() }),
        output: GameView,
        handler: async ({ input, supabase, userId }) => {
          const row = await load(supabase, input.id);
          return toView(row, parseState(row.state), userId);
        },
      }),
      apiPost({
        name: "playGame",
        input: z.object({
          id: z.uuid(),
          action: z.union([z.literal("shuffle"), z.literal("ready"), z.literal("fire")]),
          cell: z.number().int().min(0).max(63).optional(),
        }),
        output: GameView,
        handler: async ({ input, supabase, userId }) => {
          const row = await load(supabase, input.id);
          return apply(supabase, row, userId, (state) => {
            if (input.action === "shuffle") return shuffle(state, userId);
            // Whoever did not start the game takes the first shot.
            if (input.action === "ready") return ready(state, userId, opponentOf(state, row.created_by));
            if (input.cell === undefined) throw new SeaRuleError("Pick a square to fire at");
            return fire(state, userId, input.cell).state;
          });
        },
      }),
    ),
  },
});
