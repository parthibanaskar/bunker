import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Decor } from "@/lib/api-schemas/bunker";
import { apiHandlers, apiPatch, apiPost, withoutUndefined } from "@/lib/api-route";
import { createRoomForUser, myBunkerId, toJson } from "@/lib/bunker.server";

export const Route = createFileRoute("/api/public/bunker")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createBunker",
        input: z.object({ name: z.string().trim().max(40) }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const id = await createRoomForUser(supabase, userId, input.name);
          return { id: z.uuid().parse(id) };
        },
      }),
      apiPatch({
        name: "updateBunker",
        input: z.object({ name: z.string().trim().min(1).max(40).optional(), decor: Decor.optional(), pinnedNote: z.string().trim().max(280).nullable().optional() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId, request }) => {
          const id = await myBunkerId(supabase, userId, request);
          const patch = withoutUndefined({ name: input.name, decor: input.decor ? toJson(input.decor) : undefined, pinned_note: input.pinnedNote === "" ? null : input.pinnedNote });
          const { error } = await supabase.from("bunkers").update(patch).eq("id", id);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
