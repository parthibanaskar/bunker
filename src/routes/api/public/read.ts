import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/read")({
  server: {
    handlers: apiHandlers(
      // Records that the caller has read the chat up to now, so their partner sees "Seen".
      apiPost({
        name: "markRead",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ supabase }) => {
          const { error } = await supabase.rpc("mark_read");
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
