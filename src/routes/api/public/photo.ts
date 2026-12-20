import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { myBunkerId } from "@/lib/bunker.server";
import { PHOTO_BUCKET } from "@/lib/messages.server";

const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" } as const;

export const Route = createFileRoute("/api/public/photo")({
  server: {
    handlers: apiHandlers(
      // Reserves a place for one chat photo; the phone uploads the picture there, then sends a message naming `path`.
      apiPost({
        name: "startPhoto",
        input: z.object({ contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/heic"]) }),
        output: z.object({ path: z.string(), token: z.string() }),
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const path = `${bunkerId}/${crypto.randomUUID()}.${extensions[input.contentType]}`;
          const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
          if (error) throw error;
          return { path, token: data.token };
        },
      }),
    ),
  },
});
