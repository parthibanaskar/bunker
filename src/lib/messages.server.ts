import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";

export const PHOTO_BUCKET = "chat-photos";
export const MESSAGE_COLUMNS = "id, kind, body, photo_path, sender_id, hearted_by, created_at";

const Kind = z.enum(["text", "photo", "knock"]);
export const Message = z.object({
  id: z.uuid(),
  kind: Kind,
  body: z.string(),
  // The photo's address on the storage host, without the host: the phone puts its own in front.
  photoUrl: z.string().nullable(),
  mine: z.boolean(),
  lovedByMe: z.boolean(),
  lovedByThem: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});

type Row = Pick<Database["public"]["Tables"]["messages"]["Row"], "id" | "kind" | "body" | "photo_path" | "sender_id" | "hearted_by" | "created_at">;

/** Rows as the phone shows them, with a short-lived link for each photo. */
export async function toMessages(supabase: SupabaseClient<Database>, rows: Row[], userId: string): Promise<z.infer<typeof Message>[]> {
  const paths = rows.flatMap((r) => (r.photo_path ? [r.photo_path] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 60 * 60 * 6);
    if (error) throw error;
    for (const link of data) {
      if (!link.path || !link.signedUrl) continue;
      const url = new URL(link.signedUrl);
      links.set(link.path, url.pathname + url.search);
    }
  }
  return rows.map((r) => ({
    id: r.id,
    kind: Kind.catch("text").parse(r.kind),
    body: r.body,
    photoUrl: r.photo_path ? (links.get(r.photo_path) ?? null) : null,
    mine: r.sender_id === userId,
    lovedByMe: r.hearted_by.includes(userId),
    lovedByThem: r.hearted_by.some((id) => id !== userId),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}
