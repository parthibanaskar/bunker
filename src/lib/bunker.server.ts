import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";

import { apiError } from "./api-route";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function requestedBunkerIdFromRequest(request?: Request): string | null {
  const raw = request?.headers.get("x-bunker-id")?.trim();
  if (!raw || !UUID_RE.test(raw)) return null;
  return raw;
}

export async function myBunkerId(
  supabase: SupabaseClient<Database>,
  userId: string,
  request?: Request,
): Promise<string> {
  const requested = requestedBunkerIdFromRequest(request);
  if (requested) {
    const specific = await supabase
      .from("bunker_members")
      .select("bunker_id")
      .eq("user_id", userId)
      .eq("bunker_id", requested)
      .maybeSingle();
    if (specific.error) throw specific.error;
    if (specific.data) return specific.data.bunker_id;
  }

  const { data, error } = await supabase
    .from("bunker_members")
    .select("bunker_id")
    .eq("user_id", userId)
    .order("joined_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw apiError(404, "You are not in a room yet");
  return data.bunker_id;
}

function generateInviteCode(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)] ?? "A";
  }
  return out;
}

/** Create a room via RPC first, falling back to direct table inserts for multi-room users. */
export async function createRoomForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
  name: string,
): Promise<string> {
  const rpc = await supabase.rpc("create_bunker", { p_name: name });
  if (!rpc.error && rpc.data) {
    return rpc.data;
  }

  if (rpc.error && !rpc.error.message.includes("already in a bunker")) {
    rpcError(rpc.error.message);
  }

  const inviteCode = generateInviteCode(6);
  const created = await supabase
    .from("bunkers")
    .insert({
      name: name || "Our Room",
      invite_code: inviteCode,
      created_by: userId,
    })
    .select("id")
    .single();
  if (created.error) {
    throw apiError(409, "Could not create another room. Make sure multi-room SQL is applied in Supabase.");
  }

  const joined = await supabase
    .from("bunker_members")
    .insert({ bunker_id: created.data.id, user_id: userId });
  if (joined.error) {
    await supabase.from("bunkers").delete().eq("id", created.data.id);
    if (joined.error.code === "23505" || joined.error.message.includes("unique")) {
      throw apiError(
        409,
        "Your Supabase bunker_members table still has a single-room user_id constraint. Run the multi-room SQL in your Supabase SQL Editor.",
      );
    }
    throw joined.error;
  }
  return created.data.id;
}

/** Join a room by invite code via RPC first, falling back to direct multi-room membership. */
export async function joinRoomForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
  code: string,
): Promise<string> {
  const rpc = await supabase.rpc("join_bunker", { p_code: code });
  if (!rpc.error && rpc.data) {
    return rpc.data;
  }

  if (rpc.error && !rpc.error.message.includes("already in a bunker")) {
    rpcError(rpc.error.message);
  }

  const target = await supabase
    .from("bunkers")
    .select("id")
    .eq("invite_code", code.trim().toUpperCase())
    .maybeSingle();
  if (target.error) throw target.error;
  if (!target.data) throw apiError(404, "No room has that code");

  const existing = await supabase
    .from("bunker_members")
    .select("user_id")
    .eq("bunker_id", target.data.id);
  if (existing.error) throw existing.error;

  if (existing.data.some((m) => m.user_id === userId)) {
    return target.data.id;
  }
  if (existing.data.length >= 2) {
    throw apiError(409, "That room already has two people");
  }

  const inserted = await supabase
    .from("bunker_members")
    .insert({ bunker_id: target.data.id, user_id: userId });
  if (inserted.error) {
    if (inserted.error.code === "23505" || inserted.error.message.includes("unique")) {
      throw apiError(
        409,
        "Your Supabase bunker_members table still has a single-room user_id constraint. Run the multi-room SQL in your Supabase SQL Editor.",
      );
    }
    throw inserted.error;
  }
  return target.data.id;
}

export function rpcError(message: string): never {
  if (message.includes("code not found")) throw apiError(404, "No room has that code");
  if (message.includes("bunker full")) throw apiError(409, "That room already has two people");
  if (message.includes("already in a bunker")) {
    throw apiError(
      409,
      "Your Supabase database currently limits each account to 1 room.",
    );
  }
  throw new Error(message);
}

// A plain value in the shape the database's JSON columns take.
export function toJson(value: object): NonNullable<Json> {
  const out: NonNullable<Json> = JSON.parse(JSON.stringify(value));
  return out;
}
