import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/typing")({
  server: {
    handlers: apiHandlers(
      // Tells the partner's phone, for a few seconds, that the caller is writing. Nothing is stored.
      apiPost({
        name: "sendTyping",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ supabase }) => {
          const { error } = await supabase.rpc("ring_typing");
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
