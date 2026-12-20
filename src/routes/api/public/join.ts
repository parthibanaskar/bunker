import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { joinRoomForUser } from "@/lib/bunker.server";

export const Route = createFileRoute("/api/public/join")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "joinBunker",
        input: z.object({ code: z.string().trim().min(4).max(12) }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const id = await joinRoomForUser(supabase, userId, input.code);
          return { id: z.uuid().parse(id) };
        },
      }),
    ),
  },
});
