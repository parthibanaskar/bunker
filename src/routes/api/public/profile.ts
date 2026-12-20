import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Person } from "@/lib/api-schemas/bunker";
import { apiHandlers, apiPatch, apiPost, withoutUndefined } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateProfile",
        input: z.object({ displayName: z.string().trim().min(1).max(30).optional(), color: z.string().min(1).max(20).optional() }),
        output: Person,
        handler: async ({ input, supabase, userId }) => {
          const patch = withoutUndefined({ display_name: input.displayName, color: input.color });
          const { data, error } = await supabase
            .from("profiles")
            .upsert({ id: userId, ...patch })
            .select("id, display_name, color")
            .single();
          if (error) throw error;
          return { id: data.id, displayName: data.display_name, color: data.color };
        },
      }),
      // Marks the caller as active right now, which is what "online" means to their partner.
      apiPost({
        name: "heartbeat",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          const { error } = await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
