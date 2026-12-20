import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { myBunkerId, toJson } from "@/lib/bunker.server";
import {
  applyTruthDareAction,
  newTruthDareSyncState,
  parseTruthDareSyncState,
  TruthDareSyncRuleError,
  type TruthDareSyncState,
} from "@/lib/truth-dare-sync";

const ModeSchema = z.union([z.literal("normal"), z.literal("flirty"), z.literal("dark")]);
const IntensitySchema = z.union([z.literal("mild"), z.literal("medium"), z.literal("spicy")]);
const CardTypeSchema = z.union([z.literal("truth"), z.literal("dare")]);

const CustomCardSchema = z.object({
  id: z.string(),
  mode: ModeSchema,
  type: CardTypeSchema,
  intensity: IntensitySchema,
  text: z.string(),
  tags: z.array(z.string()),
  requires_players: z.number(),
  requires_props: z.boolean(),
});

const TurnSchema = z.object({
  playerId: z.string(),
  chosenType: z.union([z.literal("truth"), z.literal("dare"), z.literal("mystery")]),
  revealedType: CardTypeSchema,
  isMystery: z.boolean(),
  card: CustomCardSchema,
  resolvedText: z.string(),
  doubleDareChallengerId: z.string().nullable(),
  doubleDareTwist: z.string().nullable(),
  lieDetectorStep: z.union([z.literal("idle"), z.literal("guessing"), z.literal("revealed")]),
  lieGuesses: z.record(z.string(), z.union([z.literal("truth"), z.literal("lie")])),
  groupVotes: z.record(z.string(), z.string()),
  groupVoteWinnerId: z.string().nullable(),
});

const TruthDareSyncView = z.object({
  gameId: z.uuid(),
  myUserId: z.string(),
  myName: z.string(),
  partnerUserId: z.string().nullable(),
  partnerName: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
  state: z.object({
    v: z.literal(1),
    hostUserId: z.string(),
    partnerUserId: z.string().nullable(),
    mode: ModeSchema,
    intensity: IntensitySchema,
    ageConfirmed: z.boolean(),
    enabledPacks: z.array(z.string()),
    customCards: z.array(CustomCardSchema),
    phase: z.union([z.literal("table"), z.literal("card"), z.literal("results")]),
    round: z.number(),
    totalRounds: z.number().nullable(),
    turnsInRound: z.number(),
    spotlightUserId: z.string().nullable(),
    recentPlayerIds: z.array(z.string()),
    spinSeq: z.number(),
    usedCardIds: z.array(z.string()),
    turn: TurnSchema.nullable(),
    scores: z.record(z.string(), z.number()),
    streaks: z.record(z.string(), z.number()),
    truthsDone: z.record(z.string(), z.number()),
    daresDone: z.record(z.string(), z.number()),
    skips: z.record(z.string(), z.number()),
    doubleDaresLeft: z.record(z.string(), z.number()),
    lieGuessesCorrect: z.record(z.string(), z.number()),
    crowdVotes: z.record(z.string(), z.number()),
    bestMomentText: z.string(),
    funniestPlayerId: z.string().nullable(),
    finished: z.boolean(),
  }),
});

const ActionInputSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("set_mode"),
    mode: ModeSchema,
    intensity: IntensitySchema,
    ageConfirmed: z.boolean().optional(),
  }),
  z.object({ type: z.literal("toggle_pack"), packId: z.string() }),
  z.object({ type: z.literal("add_custom_card"), card: CustomCardSchema }),
  z.object({ type: z.literal("delete_custom_card"), id: z.string() }),
  z.object({ type: z.literal("spin"), targetUserId: z.string().optional() }),
  z.object({
    type: z.literal("draw_card"),
    playerId: z.string(),
    chosenType: z.union([z.literal("truth"), z.literal("dare"), z.literal("mystery")]),
    revealedType: CardTypeSchema,
    card: CustomCardSchema,
    resolvedText: z.string(),
    resetUsedPool: z.boolean().optional(),
    replacePreviousCardId: z.string().optional(),
  }),
  z.object({ type: z.literal("double_dare"), twistText: z.string() }),
  z.object({ type: z.literal("lie_guess"), guess: z.union([z.literal("truth"), z.literal("lie")]) }),
  z.object({ type: z.literal("lie_reveal"), actualWasTruth: z.boolean() }),
  z.object({ type: z.literal("group_vote"), targetUserId: z.string() }),
  z.object({ type: z.literal("finalize_group_vote") }),
  z.object({
    type: z.literal("resolve_turn"),
    outcome: z.union([z.literal("done"), z.literal("skip"), z.literal("not_comfortable")]),
    skipPenaltyPoints: z.number().optional(),
    scoringEnabled: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("set_recap"),
    bestMomentText: z.string().optional(),
    funniestPlayerId: z.string().nullable().optional(),
  }),
  z.object({ type: z.literal("reset_game"), totalRounds: z.number().nullable().optional() }),
]);

async function loadOrCreateSyncGame(
  supabase: Parameters<typeof myBunkerId>[0],
  userId: string,
  request?: Request,
): Promise<{
  row: { id: string; state: TruthDareSyncState; updatedAt: string };
  myName: string;
  partnerId: string | null;
  partnerName: string;
}> {
  const bunkerId = await myBunkerId(supabase, userId, request);

  const membersRes = await supabase
    .from("bunker_members")
    .select("user_id")
    .eq("bunker_id", bunkerId);
  if (membersRes.error) throw membersRes.error;
  const memberIds = membersRes.data.map((m) => m.user_id);
  const partnerId = memberIds.find((id) => id !== userId) ?? null;

  const profilesRes = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", memberIds.length > 0 ? memberIds : [userId]);
  if (profilesRes.error) throw profilesRes.error;
  const nameById = Object.fromEntries(
    profilesRes.data.map((p) => [p.id, p.display_name]),
  );
  const myName = nameById[userId] ?? "You";
  const partnerName = partnerId ? (nameById[partnerId] ?? "Your person") : "Partner (waiting)";

  const existing = await supabase
    .from("games")
    .select("id, state, updated_at")
    .eq("bunker_id", bunkerId)
    .eq("kind", "truth_dare")
    .neq("status", "finished")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing.error) throw existing.error;

  if (existing.data) {
    const parsed = parseTruthDareSyncState(existing.data.state, userId, partnerId);
    // Attach late-joining partner automatically on fetch.
    if (partnerId && !parsed.partnerUserId) {
      const patched: TruthDareSyncState = {
        ...parsed,
        partnerUserId: partnerId,
        scores: { ...parsed.scores, [partnerId]: parsed.scores[partnerId] ?? 0 },
        doubleDaresLeft: { ...parsed.doubleDaresLeft, [partnerId]: parsed.doubleDaresLeft[partnerId] ?? 2 },
      };
      const updatedAt = new Date().toISOString();
      await supabase
        .from("games")
        .update({ state: toJson(patched), updated_at: updatedAt })
        .eq("id", existing.data.id);
      return {
        row: { id: existing.data.id, state: patched, updatedAt },
        myName,
        partnerId,
        partnerName,
      };
    }
    return {
      row: {
        id: existing.data.id,
        state: parsed,
        updatedAt: new Date(existing.data.updated_at).toISOString(),
      },
      myName,
      partnerId,
      partnerName,
    };
  }

  const initial = newTruthDareSyncState(userId, partnerId);
  const inserted = await supabase
    .from("games")
    .insert({
      bunker_id: bunkerId,
      kind: "truth_dare",
      status: "playing",
      created_by: userId,
      state: toJson(initial),
    })
    .select("id, updated_at")
    .single();
  if (inserted.error) throw inserted.error;

  return {
    row: {
      id: inserted.data.id,
      state: initial,
      updatedAt: new Date(inserted.data.updated_at).toISOString(),
    },
    myName,
    partnerId,
    partnerName,
  };
}

export const Route = createFileRoute("/api/public/truth-dare")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTruthDareSync",
        output: TruthDareSyncView,
        handler: async ({ supabase, userId, request }) => {
          const loaded = await loadOrCreateSyncGame(supabase, userId, request);
          return {
            gameId: loaded.row.id,
            myUserId: userId,
            myName: loaded.myName,
            partnerUserId: loaded.partnerId,
            partnerName: loaded.partnerName,
            updatedAt: loaded.row.updatedAt,
            state: loaded.row.state,
          };
        },
      }),
      apiPost({
        name: "actTruthDareSync",
        input: ActionInputSchema,
        output: TruthDareSyncView,
        handler: async ({ input, supabase, userId, request }) => {
          const loaded = await loadOrCreateSyncGame(supabase, userId, request);
          let next: TruthDareSyncState;
          try {
            next = applyTruthDareAction(loaded.row.state, userId, input);
          } catch (e) {
            if (e instanceof TruthDareSyncRuleError) throw apiError(409, e.message);
            throw e;
          }
          const updatedAt = new Date().toISOString();
          const { error } = await supabase
            .from("games")
            .update({
              state: toJson(next),
              status: "playing",
              updated_at: updatedAt,
            })
            .eq("id", loaded.row.id);
          if (error) throw error;

          return {
            gameId: loaded.row.id,
            myUserId: userId,
            myName: loaded.myName,
            partnerUserId: loaded.partnerId,
            partnerName: loaded.partnerName,
            updatedAt,
            state: next,
          };
        },
      }),
    ),
  },
});
