import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";
import { myBunkerId } from "@/lib/bunker.server";
import {
  classifyJournalRows,
  encodePrivateMood,
  encodeTilePayload,
  encodeVibePayload,
  getDailyPrompt,
  localDayKey,
  TILE_MOOD_TAG,
  TileKindSchema,
  VIBE_MOOD_TAG,
} from "@/lib/diary";
import { PHOTO_BUCKET } from "@/lib/messages.server";

const iso = (v: string) => new Date(v).toISOString();

const DiaryEntrySchema = z.object({
  id: z.uuid(),
  body: z.string(),
  mood: z.string(),
  mine: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});

const VibeViewSchema = z.object({
  mood: z.string(),
  energy: z.number(),
  note: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
});

const MoodTileSchema = z.object({
  id: z.uuid(),
  kind: TileKindSchema,
  title: z.string(),
  text: z.string(),
  accent: z.string(),
  emoji: z.string(),
  photoUrl: z.string().nullable(),
  mine: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});

const CapsuleSchema = z.object({
  id: z.uuid(),
  mine: z.boolean(),
  opensAt: z.iso.datetime({ offset: true }),
  createdAt: z.iso.datetime({ offset: true }),
  body: z.string().nullable(),
});

const WishSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  mine: z.boolean(),
  doneAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

const DailyHistorySchema = z.object({
  day: z.string(),
  prompt: z.string(),
  myAnswer: z.string(),
  partnerAnswer: z.string().nullable(),
});

const WrappedSchema = z.object({
  messagesMine: z.number(),
  messagesTheirs: z.number(),
  photos: z.number(),
  knocksMine: z.number(),
  knocksTheirs: z.number(),
  heartsMine: z.number(),
  heartsTheirs: z.number(),
  busiestHour: z.number().nullable(),
  daysChatted: z.number(),
  longestStreak: z.number(),
  gamesPlayed: z.number(),
  winsMine: z.number(),
  winsTheirs: z.number(),
  journalEntries: z.number(),
  capsules: z.number(),
  wishesDone: z.number(),
  questionsAnswered: z.number(),
});

export const Route = createFileRoute("/api/public/diary")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getDiary",
        input: z.object({ tzMinutes: z.number().int().min(-840).max(840).optional() }),
        output: z.object({
          bunkerCreatedAt: z.iso.datetime({ offset: true }),
          serverNow: z.iso.datetime({ offset: true }),
          myName: z.string(),
          partnerName: z.string().nullable(),
          myVibe: VibeViewSchema.nullable(),
          partnerVibe: VibeViewSchema.nullable(),
          tiles: z.array(MoodTileSchema),
          journal: z.array(DiaryEntrySchema),
          privateDiary: z.array(DiaryEntrySchema),
          moodStats: z.array(z.object({ mood: z.string(), count: z.number() })),
          capsules: z.array(CapsuleSchema),
          wishes: z.array(WishSchema),
          dailyQuestion: z.object({
            day: z.string(),
            prompt: z.string(),
            myAnswer: z.string().nullable(),
            partnerAnswer: z.string().nullable(),
            history: z.array(DailyHistorySchema),
          }),
          wrapped: WrappedSchema.nullable(),
        }),
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const tzMinutes = input.tzMinutes ?? 0;

          const [bunkerRes, myProfRes, othersRes, journalRes, capsuleRes, wishesRes, answersRes, wrappedRes] =
            await Promise.all([
              supabase.from("bunkers").select("created_at").eq("id", bunkerId).single(),
              supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
              supabase.from("bunker_members").select("user_id").eq("bunker_id", bunkerId).neq("user_id", userId).limit(1),
              supabase
                .from("journal_entries")
                .select("id, author_id, body, mood, created_at")
                .eq("bunker_id", bunkerId)
                .order("created_at", { ascending: false })
                .limit(200),
              supabase.rpc("capsule_list"),
              supabase
                .from("wishes")
                .select("id, author_id, title, done_at, created_at")
                .eq("bunker_id", bunkerId)
                .order("created_at", { ascending: false })
                .limit(100),
              supabase
                .from("daily_answers")
                .select("user_id, day, body")
                .eq("bunker_id", bunkerId)
                .order("day", { ascending: false })
                .limit(60),
              supabase.rpc("bunker_wrapped", { p_tz_minutes: tzMinutes }),
            ]);

          if (bunkerRes.error) throw bunkerRes.error;
          if (myProfRes.error) throw myProfRes.error;
          if (othersRes.error) throw othersRes.error;
          if (journalRes.error) throw journalRes.error;
          if (capsuleRes.error) throw capsuleRes.error;
          if (wishesRes.error) throw wishesRes.error;
          if (answersRes.error) throw answersRes.error;

          let partnerName: string | null = null;
          const partnerId = othersRes.data[0]?.user_id;
          if (partnerId) {
            const p = await supabase.from("profiles").select("display_name").eq("id", partnerId).maybeSingle();
            if (p.data?.display_name) partnerName = p.data.display_name;
          }

          const classified = classifyJournalRows(journalRes.data, userId);

          const photoPaths = classified.tiles.flatMap((t) => (t.photoPath ? [t.photoPath] : []));
          const photoLinks = new Map<string, string>();
          if (photoPaths.length > 0) {
            const signed = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(photoPaths, 60 * 60 * 6);
            if (!signed.error && signed.data) {
              for (const item of signed.data) {
                if (item.path && item.signedUrl) {
                  photoLinks.set(item.path, item.signedUrl);
                }
              }
            }
          }

          const tiles = classified.tiles.map((t) => ({
            id: t.id,
            kind: t.kind,
            title: t.title,
            text: t.text,
            accent: t.accent,
            emoji: t.emoji,
            photoUrl: t.photoPath ? (photoLinks.get(t.photoPath) ?? null) : null,
            mine: t.mine,
            createdAt: t.createdAt,
          }));

          const capsules = capsuleRes.data.map((c) => ({
            id: c.id,
            mine: c.author_id === userId,
            opensAt: iso(c.opens_at),
            createdAt: iso(c.created_at),
            body: c.body,
          }));

          const wishes = wishesRes.data.map((w) => ({
            id: w.id,
            title: w.title,
            mine: w.author_id === userId,
            doneAt: w.done_at ? iso(w.done_at) : null,
            createdAt: iso(w.created_at),
          }));

          const today = localDayKey(Date.now(), tzMinutes);
          const answersByDay = new Map<string, { mine: string | null; partner: string | null }>();
          for (const row of answersRes.data) {
            const slot = answersByDay.get(row.day) ?? { mine: null, partner: null };
            if (row.user_id === userId) slot.mine = row.body;
            else slot.partner = row.body;
            answersByDay.set(row.day, slot);
          }

          const todayAnswers = answersByDay.get(today) ?? { mine: null, partner: null };
          const history: z.infer<typeof DailyHistorySchema>[] = [];
          for (const [day, pair] of answersByDay.entries()) {
            if (day === today || !pair.mine) continue;
            history.push({
              day,
              prompt: getDailyPrompt(day),
              myAnswer: pair.mine,
              partnerAnswer: pair.partner,
            });
          }

          const parsedWrapped = WrappedSchema.safeParse(wrappedRes.error ? null : wrappedRes.data);

          return {
            bunkerCreatedAt: iso(bunkerRes.data.created_at),
            serverNow: new Date().toISOString(),
            myName: myProfRes.data?.display_name || "You",
            partnerName,
            myVibe: classified.myVibe,
            partnerVibe: classified.partnerVibe,
            tiles,
            journal: classified.journal,
            privateDiary: classified.privateDiary,
            moodStats: classified.moodStats,
            capsules,
            wishes,
            dailyQuestion: {
              day: today,
              prompt: getDailyPrompt(today),
              myAnswer: todayAnswers.mine,
              partnerAnswer: todayAnswers.mine ? todayAnswers.partner : null,
              history: history.slice(0, 14),
            },
            wrapped: parsedWrapped.success ? parsedWrapped.data : null,
          };
        },
      }),

      apiPost({
        name: "createDiaryItem",
        input: z.object({
          kind: z.enum(["journal", "private", "vibe", "tile", "capsule", "wish", "dailyAnswer"]),
          body: z.string().trim().max(4000).optional(),
          mood: z.string().trim().max(20).optional(),
          energy: z.number().int().min(1).max(5).optional(),
          note: z.string().trim().max(180).optional(),
          tileKind: TileKindSchema.optional(),
          title: z.string().trim().max(120).optional(),
          accent: z.string().trim().max(24).optional(),
          emoji: z.string().trim().max(16).optional(),
          photoPath: z.string().trim().max(240).optional(),
          opensAt: z.iso.datetime({ offset: true }).optional(),
          day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);

          if (input.kind === "journal" || input.kind === "private") {
            if (!input.body) throw apiError(400, "Write something first");
            const mood =
              input.kind === "private"
                ? encodePrivateMood(input.mood ?? "calm")
                : (input.mood ?? "warm").slice(0, 20) || "warm";
            const { error } = await supabase
              .from("journal_entries")
              .insert({ bunker_id: bunkerId, author_id: userId, body: input.body, mood });
            if (error) throw error;
            return { ok: true };
          }

          if (input.kind === "vibe") {
            const payload = encodeVibePayload({
              mood: input.mood ?? "warm",
              energy: input.energy ?? 4,
              note: input.note ?? "",
            });
            const { error } = await supabase
              .from("journal_entries")
              .insert({ bunker_id: bunkerId, author_id: userId, body: payload, mood: VIBE_MOOD_TAG });
            if (error) throw error;
            return { ok: true };
          }

          if (input.kind === "tile") {
            if (!input.title) throw apiError(400, "Add a title for your mood tile");
            if (input.photoPath && (!input.photoPath.startsWith(`${bunkerId}/`) || input.photoPath.includes(".."))) {
              throw apiError(400, "That photo is not in your bunker");
            }
            const payload = encodeTilePayload({
              kind: input.tileKind ?? (input.photoPath ? "photo" : "quote"),
              title: input.title,
              text: input.body ?? "",
              accent: input.accent ?? "#a78bfa",
              emoji: input.emoji ?? "✨",
              photoPath: input.photoPath,
            });
            const { error } = await supabase
              .from("journal_entries")
              .insert({ bunker_id: bunkerId, author_id: userId, body: payload, mood: TILE_MOOD_TAG });
            if (error) throw error;
            return { ok: true };
          }

          if (input.kind === "capsule") {
            if (!input.body) throw apiError(400, "Write a note for your time capsule");
            if (!input.opensAt) throw apiError(400, "Choose an open date");
            const opensMs = new Date(input.opensAt).getTime();
            if (!Number.isFinite(opensMs) || opensMs <= Date.now() + 30_000) {
              throw apiError(400, "Choose an open time in the future");
            }
            const { error } = await supabase
              .from("time_capsules")
              .insert({ bunker_id: bunkerId, author_id: userId, body: input.body, opens_at: input.opensAt });
            if (error) throw error;
            return { ok: true };
          }

          if (input.kind === "wish") {
            if (!input.title) throw apiError(400, "Write a wish first");
            const { error } = await supabase
              .from("wishes")
              .insert({ bunker_id: bunkerId, author_id: userId, title: input.title.slice(0, 120) });
            if (error) throw error;
            return { ok: true };
          }

          if (!input.body) throw apiError(400, "Write your answer first");
          const day = input.day ?? localDayKey(Date.now(), 0);
          const { error } = await supabase
            .from("daily_answers")
            .insert({ bunker_id: bunkerId, user_id: userId, day, body: input.body.slice(0, 500) });
          if (error) throw error;
          return { ok: true };
        },
      }),

      apiPatch({
        name: "toggleWish",
        input: z.object({ id: z.uuid(), done: z.boolean() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          const { error } = await supabase
            .from("wishes")
            .update({ done_at: input.done ? new Date().toISOString() : null })
            .eq("id", input.id)
            .eq("bunker_id", bunkerId);
          if (error) throw error;
          return { ok: true };
        },
      }),

      apiDelete({
        name: "deleteDiaryItem",
        input: z.object({ kind: z.enum(["journal", "wish"]), id: z.uuid() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId, request }) => {
          const bunkerId = await myBunkerId(supabase, userId, request);
          if (input.kind === "wish") {
            const { error } = await supabase.from("wishes").delete().eq("id", input.id).eq("bunker_id", bunkerId);
            if (error) throw error;
            return { ok: true };
          }
          const { error } = await supabase
            .from("journal_entries")
            .delete()
            .eq("id", input.id)
            .eq("bunker_id", bunkerId)
            .eq("author_id", userId);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
