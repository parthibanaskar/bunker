import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/heart")({
  server: {
    handlers: apiHandlers(
      // Leaves the caller's heart on a message, or takes it back.
      apiPost({
        name: "toggleHeart",
        input: z.object({ messageId: z.uuid() }),
        output: z.object({ loved: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("toggle_heart", { p_message: input.messageId });
          if (error) {
            if (error.message.includes("Message not found")) throw apiError(404, "That message is gone");
            throw error;
          }
          return { loved: data === true };
        },
      }),
    ),
  },
});
