import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { myBunkerId, toJson } from "@/lib/bunker.server";

const GameKindSchema = z.union([z.literal("pool"), z.literal("carrom"), z.literal("uno")]);

const GameRecordSchema = z.object({
  wins: z.number(),
  losses: z.number(),
  bestScore: z.number(),
  matches: z.number(),
});

const ArcadeStatsOutput = z.object({
  pool: GameRecordSchema,
  carrom: GameRecordSchema,
  uno: GameRecordSchema,
});

type ArcadeGameKind = "pool" | "carrom" | "uno";
type GameRecord = { wins: number; losses: number; bestScore: number; matches: number };
type ArcadeState = { pool: GameRecord; carrom: GameRecord; uno: GameRecord };

function emptyRecord(): GameRecord {
  return { wins: 0, losses: 0, bestScore: 0, matches: 0 };
}

function emptyArcadeState(): ArcadeState {
  return { pool: emptyRecord(), carrom: emptyRecord(), uno: emptyRecord() };
}

function parseRecord(raw: unknown): GameRecord {
  if (typeof raw !== "object" || raw === null) return emptyRecord();
  const r = Object.fromEntries(Object.entries(raw));
  return {
    wins: typeof r["wins"] === "number" ? r["wins"] : 0,
    losses: typeof r["losses"] === "number" ? r["losses"] : 0,
    bestScore: typeof r["bestScore"] === "number" ? r["bestScore"] : 0,
    matches: typeof r["matches"] === "number" ? r["matches"] : 0,
  };
}

function parseArcadeState(raw: unknown): ArcadeState {
  if (typeof raw !== "object" || raw === null) return emptyArcadeState();
  const r = Object.fromEntries(Object.entries(raw));
  return {
    pool: parseRecord(r["pool"]),
    carrom: parseRecord(r["carrom"]),
    uno: parseRecord(r["uno"]),
  };
}

export const Route = createFileRoute("/api/public/arcade")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getArcadeStats",
        output: ArcadeStatsOutput,
        handler: async ({ supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const existing = await supabase
            .from("games")
            .select("state")
            .eq("bunker_id", bunkerId)
            .eq("kind", "arcade_stats")
            .limit(1)
            .maybeSingle();
          if (existing.error) throw existing.error;
          return parseArcadeState(existing.data?.state);
        },
      }),
      apiPost({
        name: "recordArcadeMatch",
        input: z.object({
          game: GameKindSchema,
          won: z.boolean(),
          score: z.number().int().min(0).max(10000),
        }),
        output: ArcadeStatsOutput,
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const existing = await supabase
            .from("games")
            .select("id, state")
            .eq("bunker_id", bunkerId)
            .eq("kind", "arcade_stats")
            .limit(1)
            .maybeSingle();
          if (existing.error) throw existing.error;

          const cur = parseArcadeState(existing.data?.state);
          const kind: ArcadeGameKind = input.game;
          const prev = cur[kind];
          const updated: ArcadeState = {
            ...cur,
            [kind]: {
              wins: prev.wins + (input.won ? 1 : 0),
              losses: prev.losses + (input.won ? 0 : 1),
              bestScore: Math.max(prev.bestScore, input.score),
              matches: prev.matches + 1,
            },
          };

          const nowIso = new Date().toISOString();
          if (existing.data) {
            const { error } = await supabase
              .from("games")
              .update({ state: toJson(updated), updated_at: nowIso })
              .eq("id", existing.data.id);
            if (error) throw error;
          } else {
            const { error } = await supabase.from("games").insert({
              bunker_id: bunkerId,
              kind: "arcade_stats",
              status: "playing",
              created_by: userId,
              state: toJson(updated),
            });
            if (error) throw error;
          }
          return updated;
        },
      }),
    ),
  },
});
