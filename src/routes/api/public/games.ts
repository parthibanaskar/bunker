import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { myBunkerId, toJson } from "@/lib/bunker.server";
import { newGame, parseState, statusOf } from "@/lib/seabattle";

const Summary = z.object({
  id: z.uuid(),
  kind: z.string(),
  status: z.string(),
  myTurn: z.boolean(),
  won: z.boolean().nullable(),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const Route = createFileRoute("/api/public/games")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listGames",
        output: z.object({ games: z.array(Summary), wins: z.number(), losses: z.number() }),
        handler: async ({ supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const { data, error } = await supabase
            .from("games")
            .select("id, kind, state, updated_at")
            .eq("bunker_id", bunkerId)
            .eq("kind", "seabattle")
            .order("created_at", { ascending: false })
            .order("id")
            .limit(30);
          if (error) throw error;
          const games = data.map((g) => {
            const state = parseState(g.state);
            return {
              id: g.id,
              kind: g.kind,
              status: statusOf(state),
              myTurn: state.turn === userId,
              won: state.winner ? state.winner === userId : null,
              updatedAt: new Date(g.updated_at).toISOString(),
            };
          });
          const finished = await supabase.from("games").select("state").eq("bunker_id", bunkerId).eq("kind", "seabattle").eq("status", "finished").order("created_at", { ascending: false }).limit(500);
          if (finished.error) throw finished.error;
          const winners = finished.data.map((r) => parseState(r.state).winner);
          return { games, wins: winners.filter((w) => w === userId).length, losses: winners.filter((w) => w && w !== userId).length };
        },
      }),
      apiPost({
        name: "createGame",
        input: z.object({ kind: z.literal("seabattle") }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const others = await supabase.from("bunker_members").select("user_id").eq("bunker_id", bunkerId).neq("user_id", userId).limit(1);
          if (others.error) throw others.error;
          const partner = others.data[0]?.user_id;
          if (!partner) throw apiError(409, "Your partner has not joined the bunker yet");
          const open = await supabase.from("games").select("id").eq("bunker_id", bunkerId).eq("kind", "seabattle").neq("status", "finished").limit(1);
          if (open.error) throw open.error;
          if (open.data[0]) return { id: open.data[0].id };
          const { data, error } = await supabase
            .from("games")
            .insert({ bunker_id: bunkerId, kind: "seabattle", status: "setup", created_by: userId, state: toJson(newGame(userId, partner)) })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
    ),
  },
});
