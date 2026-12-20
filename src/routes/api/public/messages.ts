import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { myBunkerId } from "@/lib/bunker.server";
import { Message, MESSAGE_COLUMNS, toMessages } from "@/lib/messages.server";

export const Route = createFileRoute("/api/public/messages")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMessages",
        // Newest first; pass the oldest createdAt you hold as `before` to load the page before it.
        input: z.object({ before: z.iso.datetime({ offset: true }).optional() }),
        output: z.object({ messages: z.array(Message), hasMore: z.boolean(), partnerReadAt: z.iso.datetime({ offset: true }).nullable() }),
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const limit = 40;
          let query = supabase
            .from("messages")
            .select(MESSAGE_COLUMNS)
            .eq("bunker_id", bunkerId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(limit + 1);
          if (input.before) query = query.lt("created_at", input.before);
          const { data, error } = await query;
          if (error) throw error;
          const partner = await supabase.from("bunker_members").select("last_read_at").eq("bunker_id", bunkerId).neq("user_id", userId).limit(1);
          if (partner.error) throw partner.error;
          const readAt = partner.data[0]?.last_read_at;
          return {
            hasMore: data.length > limit,
            messages: await toMessages(supabase, data.slice(0, limit), userId),
            partnerReadAt: readAt ? new Date(readAt).toISOString() : null,
          };
        },
      }),
      apiPost({
        name: "sendMessage",
        // A text needs `body`; a photo needs the `photoPath` that startPhoto gave; a knock needs neither.
        input: z.object({ body: z.string().trim().max(2000).optional(), kind: z.enum(["text", "knock"]).optional(), photoPath: z.string().max(200).optional() }),
        output: Message,
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          let row: { kind: string; body: string; photo_path: string | null };
          if (input.photoPath) {
            if (!input.photoPath.startsWith(`${bunkerId}/`) || input.photoPath.includes("..")) throw apiError(400, "That photo is not in your bunker");
            row = { kind: "photo", body: input.body ?? "", photo_path: input.photoPath };
          } else if (input.kind === "knock") {
            row = { kind: "knock", body: "", photo_path: null };
          } else {
            if (!input.body) throw apiError(400, "Write something first");
            row = { kind: "text", body: input.body, photo_path: null };
          }
          const { data, error } = await supabase
            .from("messages")
            .insert({ bunker_id: bunkerId, sender_id: userId, ...row })
            .select(MESSAGE_COLUMNS)
            .single();
          if (error) throw error;
          const [message] = await toMessages(supabase, [data], userId);
          if (!message) throw new Error("Message was not saved");
          return message;
        },
      }),
    ),
  },
});
