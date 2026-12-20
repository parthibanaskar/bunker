import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import type { Json } from "@/integrations/supabase/types";
import { MusicState } from "@/lib/api-schemas/bunker";
import { apiGet, apiHandlers, apiPut, withoutUndefined } from "@/lib/api-route";
import { myBunkerId, toJson } from "@/lib/bunker.server";

type Row = { track_id: string; is_playing: boolean; position_ms: number; ambient: Json; updated_at: string; updated_by: string | null };
const COLUMNS = "track_id, is_playing, position_ms, ambient, updated_at, updated_by";

function toState(row: Row, userId: string) {
  const ambient = z.record(z.string(), z.number()).safeParse(row.ambient);
  return {
    trackId: row.track_id,
    isPlaying: row.is_playing,
    positionMs: row.position_ms,
    ambient: ambient.success ? ambient.data : {},
    updatedAt: new Date(row.updated_at).toISOString(),
    updatedByMe: row.updated_by === userId,
    serverNow: new Date().toISOString(),
  };
}

export const Route = createFileRoute("/api/public/music")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMusic",
        output: MusicState,
        handler: async ({ supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const { data, error } = await supabase.from("music_states").upsert({ bunker_id: bunkerId }, { onConflict: "bunker_id", ignoreDuplicates: true }).select(COLUMNS);
          if (error) throw error;
          if (data[0]) return toState(data[0], userId);
          const existing = await supabase.from("music_states").select(COLUMNS).eq("bunker_id", bunkerId).single();
          if (existing.error) throw existing.error;
          return toState(existing.data, userId);
        },
      }),
      // What one person sets here is what both phones play: the track, play or pause, where in the track, and the ambient mix.
      apiPut({
        name: "setMusic",
        input: z.object({
          trackId: z.string().min(1).max(60).optional(),
          isPlaying: z.boolean().optional(),
          positionMs: z.number().int().min(0).max(3_600_000).optional(),
          ambient: z.record(z.string().max(20), z.number().min(0).max(1)).optional(),
        }),
        output: MusicState,
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const patch = withoutUndefined({
            track_id: input.trackId,
            is_playing: input.isPlaying,
            position_ms: input.positionMs,
            ambient: input.ambient ? toJson(input.ambient) : undefined,
          });
          const { data, error } = await supabase
            .from("music_states")
            .upsert({ bunker_id: bunkerId, ...patch, updated_by: userId, updated_at: new Date().toISOString() }, { onConflict: "bunker_id" })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return toState(data, userId);
        },
      }),
    ),
  },
});
