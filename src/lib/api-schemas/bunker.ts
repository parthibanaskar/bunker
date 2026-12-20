import { z } from "zod/v4";

export const DecorItem = z.object({
  id: z.string().min(1).max(40),
  kind: z.string().min(1).max(40),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export const Decor = z.array(DecorItem).max(24);

export const Person = z.object({ id: z.uuid(), displayName: z.string(), color: z.string() });

export const GameView = z.object({
  id: z.uuid(),
  kind: z.string(),
  status: z.string(),
  myTurn: z.boolean(),
  won: z.boolean().nullable(),
  me: z.object({ ready: z.boolean(), ships: z.array(z.array(z.number())), incoming: z.array(z.number()) }),
  them: z.object({
    ready: z.boolean(),
    shots: z.array(z.object({ cell: z.number(), hit: z.boolean() })),
    sunk: z.array(z.array(z.number())),
    remaining: z.number(),
  }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const MusicState = z.object({
  trackId: z.string(),
  isPlaying: z.boolean(),
  positionMs: z.number(),
  ambient: z.record(z.string(), z.number()),
  updatedAt: z.iso.datetime({ offset: true }),
  updatedByMe: z.boolean(),
  serverNow: z.iso.datetime({ offset: true }),
});
