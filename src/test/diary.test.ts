import { describe, expect, it } from "vitest";

import {
  capsuleStatus,
  classifyJournalRows,
  encodePrivateMood,
  encodeTilePayload,
  encodeVibePayload,
  getDailyPrompt,
  isPrivateMood,
  localDayKey,
  milestoneProgress,
  stripPrivateMood,
  TILE_MOOD_TAG,
  VIBE_MOOD_TAG,
} from "@/lib/diary";

describe("Diary pure module", () => {
  it("encodes and isolates strict-private diary rows from partner", () => {
    const me = "user-a";
    const partner = "user-b";
    const priv = encodePrivateMood("rainy");
    expect(isPrivateMood(priv)).toBe(true);
    expect(priv.length).toBeLessThanOrEqual(20);
    expect(stripPrivateMood(priv)).toBe("rainy");

    const result = classifyJournalRows(
      [
        { id: "1", author_id: me, body: "My secret thought", mood: priv, created_at: "2026-12-20T08:00:00Z" },
        { id: "2", author_id: partner, body: "Partner secret", mood: encodePrivateMood("calm"), created_at: "2026-12-20T08:05:00Z" },
        { id: "3", author_id: partner, body: "Shared brunch note", mood: "warm", created_at: "2026-12-20T08:10:00Z" },
      ],
      me,
    );

    expect(result.privateDiary).toHaveLength(1);
    expect(result.privateDiary[0]?.body).toBe("My secret thought");
    expect(result.privateDiary[0]?.mood).toBe("rainy");
    expect(result.journal).toHaveLength(1);
    expect(result.journal[0]?.body).toBe("Shared brunch note");
    expect(result.journal[0]?.mine).toBe(false);
    expect(result.moodStats).toEqual([
      { mood: "warm", count: 1 },
      { mood: "rainy", count: 1 },
    ]);
  });

  it("extracts latest live vibe per partner and pinned mood board tiles", () => {
    const me = "user-a";
    const partner = "user-b";
    const res = classifyJournalRows(
      [
        {
          id: "v-old",
          author_id: me,
          body: encodeVibePayload({ mood: "rainy", energy: 2, note: "earlier" }),
          mood: VIBE_MOOD_TAG,
          created_at: "2026-12-20T06:00:00Z",
        },
        {
          id: "v-new",
          author_id: me,
          body: encodeVibePayload({ mood: "happy", energy: 5, note: "coffee ready!" }),
          mood: VIBE_MOOD_TAG,
          created_at: "2026-12-20T09:00:00Z",
        },
        {
          id: "v-partner",
          author_id: partner,
          body: encodeVibePayload({ mood: "missing", energy: 4, note: "thinking of u" }),
          mood: VIBE_MOOD_TAG,
          created_at: "2026-12-20T08:30:00Z",
        },
        {
          id: "t-1",
          author_id: partner,
          body: encodeTilePayload({
            kind: "quote",
            title: "Midnight rule",
            text: "Tea before midnight talks.",
            accent: "#a78bfa",
            emoji: "🕯️",
          }),
          mood: TILE_MOOD_TAG,
          created_at: "2026-12-20T07:00:00Z",
        },
      ],
      me,
    );

    expect(res.myVibe?.mood).toBe("happy");
    expect(res.myVibe?.energy).toBe(5);
    expect(res.partnerVibe?.mood).toBe("missing");
    expect(res.tiles).toHaveLength(1);
    expect(res.tiles[0]?.kind).toBe("quote");
    expect(res.tiles[0]?.mine).toBe(false);
  });

  it("computes local day keys, deterministic daily prompts, capsule countdowns, and milestones", () => {
    const day = localDayKey(Date.UTC(2026, 11, 20, 20, 0, 0), 330);
    expect(day).toBe("2026-12-21");
    expect(getDailyPrompt(day)).toBe(getDailyPrompt(day));
    expect(getDailyPrompt(day).length).toBeGreaterThan(10);

    const now = Date.UTC(2026, 11, 20, 12, 0, 0);
    expect(capsuleStatus(new Date(now - 1000).toISOString(), now)).toEqual({
      isOpen: true,
      remainingMs: 0,
      label: "Unlocked",
    });
    expect(capsuleStatus(new Date(now + 2 * 86_400_000 + 3 * 3_600_000).toISOString(), now)).toEqual({
      isOpen: false,
      remainingMs: 2 * 86_400_000 + 3 * 3_600_000,
      label: "Opens in 2d 3h",
    });

    const m = milestoneProgress(new Date(now - 42 * 86_400_000).toISOString(), now);
    expect(m.daysTogether).toBe(42);
    expect(m.nextMilestoneDays).toBe(50);
    expect(m.daysLeft).toBe(8);
  });
});
