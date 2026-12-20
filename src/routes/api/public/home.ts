import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Decor, Person } from "@/lib/api-schemas/bunker";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { requestedBunkerIdFromRequest } from "@/lib/bunker.server";

const iso = (v: string) => new Date(v).toISOString();

const RoomSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  inviteCode: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  partnerName: z.string().nullable(),
  partnerLastSeenAt: z.iso.datetime({ offset: true }).nullable(),
});

export const Route = createFileRoute("/api/public/home")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getHome",
        output: z.object({
          me: Person,
          rooms: z.array(RoomSummary),
          bunker: z
            .object({
              id: z.uuid(),
              name: z.string(),
              inviteCode: z.string(),
              createdAt: z.iso.datetime({ offset: true }),
              decor: Decor,
              pinnedNote: z.string().nullable(),
              // When the partner last knocked, so the phone can buzz once for it.
              lastKnockAt: z.iso.datetime({ offset: true }).nullable(),
              partner: Person.extend({ lastSeenAt: z.iso.datetime({ offset: true }) }).nullable(),
            })
            .nullable(),
          serverNow: z.iso.datetime({ offset: true }),
        }),
        handler: async ({ supabase, userId, request }) => {
          const found = await supabase.from("profiles").select("id, display_name, color").eq("id", userId).maybeSingle();
          if (found.error) throw found.error;
          let me = found.data;
          if (!me) {
            const created = await supabase.from("profiles").insert({ id: userId }).select("id, display_name, color").single();
            if (created.error) throw created.error;
            me = created.data;
          }
          const mine = { id: me.id, displayName: me.display_name, color: me.color };
          const serverNow = new Date().toISOString();

          const memberships = await supabase
            .from("bunker_members")
            .select("bunker_id")
            .eq("user_id", userId)
            .order("joined_at", { ascending: true });
          if (memberships.error) throw memberships.error;

          const bunkerIds = memberships.data.map((m) => m.bunker_id);
          if (bunkerIds.length === 0) return { me: mine, rooms: [], bunker: null, serverNow };

          const allBunkers = await supabase
            .from("bunkers")
            .select("id, name, invite_code, created_at, decor, pinned_note")
            .in("id", bunkerIds);
          if (allBunkers.error) throw allBunkers.error;

          const allMembers = await supabase
            .from("bunker_members")
            .select("bunker_id, user_id")
            .in("bunker_id", bunkerIds)
            .neq("user_id", userId);
          if (allMembers.error) throw allMembers.error;

          const partnerIds = Array.from(new Set(allMembers.data.map((m) => m.user_id)));
          const partnerProfiles =
            partnerIds.length > 0
              ? await supabase.from("profiles").select("id, display_name, color, last_seen_at").in("id", partnerIds)
              : { data: [], error: null };
          if (partnerProfiles.error) throw partnerProfiles.error;
          const profileMap = new Map(partnerProfiles.data.map((p) => [p.id, p]));

          const rooms = bunkerIds
            .map((bid) => {
              const row = allBunkers.data.find((b) => b.id === bid);
              if (!row) return null;
              const partnerMember = allMembers.data.find((m) => m.bunker_id === bid);
              const partnerProf = partnerMember ? profileMap.get(partnerMember.user_id) : undefined;
              return {
                id: row.id,
                name: row.name,
                inviteCode: row.invite_code,
                createdAt: iso(row.created_at),
                partnerName: partnerProf ? partnerProf.display_name : null,
                partnerLastSeenAt: partnerProf ? iso(partnerProf.last_seen_at) : null,
              };
            })
            .filter((r): r is NonNullable<typeof r> => r !== null);

          const requestedId = requestedBunkerIdFromRequest(request);
          const activeRow =
            (requestedId ? allBunkers.data.find((b) => b.id === requestedId) : undefined) ??
            allBunkers.data.find((b) => b.id === bunkerIds[0]) ??
            allBunkers.data[0];

          if (!activeRow) return { me: mine, rooms, bunker: null, serverNow };

          const activePartnerId = allMembers.data.find((m) => m.bunker_id === activeRow.id)?.user_id;
          const activePartnerProf = activePartnerId ? profileMap.get(activePartnerId) : undefined;
          const partner = activePartnerProf
            ? {
                id: activePartnerProf.id,
                displayName: activePartnerProf.display_name,
                color: activePartnerProf.color,
                lastSeenAt: iso(activePartnerProf.last_seen_at),
              }
            : null;

          const knock = await supabase
            .from("messages")
            .select("created_at")
            .eq("bunker_id", activeRow.id)
            .eq("kind", "knock")
            .neq("sender_id", userId)
            .order("created_at", { ascending: false })
            .limit(1);
          if (knock.error) throw knock.error;
          const knockAt = knock.data[0]?.created_at;
          const decor = Decor.safeParse(activeRow.decor);

          return {
            me: mine,
            rooms,
            bunker: {
              id: activeRow.id,
              name: activeRow.name,
              inviteCode: activeRow.invite_code,
              createdAt: iso(activeRow.created_at),
              decor: decor.success ? decor.data : [],
              pinnedNote: activeRow.pinned_note,
              lastKnockAt: knockAt ? iso(knockAt) : null,
              partner,
            },
            serverNow,
          };
        },
      }),
    ),
  },
});
