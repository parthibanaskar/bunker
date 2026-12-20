import { expect, test } from "bun:test";

import { ago, clock } from "./time";

test("ago reads as people say it", () => {
  const now = 1_000_000_000;
  expect(ago(now - 30_000, now)).toBe("a minute ago");
  expect(ago(now - 5 * 60_000, now)).toBe("5 min ago");
  expect(ago(now - 60 * 60_000, now)).toBe("an hour ago");
  expect(ago(now - 26 * 3600_000, now)).toBe("yesterday");
});

test("clock is 12-hour", () => {
  expect(clock(new Date(2026, 0, 1, 0, 5).toISOString())).toBe("12:05 am");
  expect(clock(new Date(2026, 0, 1, 15, 30).toISOString())).toBe("3:30 pm");
});
