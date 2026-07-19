import { describe, it, expect, vi, beforeEach } from "vitest";

const findStreakByUserId = vi.fn();

vi.mock("../repository/streak-state.repository", () => ({
  findStreakByUserId: (...args: unknown[]) => findStreakByUserId(...args)
}));

// Freezes "today" so the lapse-detection math is deterministic — the
// real currentCalendarDateUTC() is exercised by the other unit tests
// (record-solve-activity.service.test.ts) and by the integration
// suite; this file only needs a fixed reference point.
vi.mock("../../../shared/time", async () => {
  const actual = await vi.importActual<typeof import("../../../shared/time")>("../../../shared/time");
  return {
    ...actual,
    currentCalendarDateUTC: () => new Date(Date.UTC(2026, 0, 10)) // "today" = Jan 10, 2026
  };
});

import { getUserStreak, getCurrentStreakSnapshot } from "./get-streak.service";

describe("getUserStreak (read-only, no side effects)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("a user with no StreakState row yet reads as a real, honest zero — not an error or a distinct empty state", async () => {
    findStreakByUserId.mockResolvedValue(null);

    const result = await getUserStreak("user-1");

    expect(result).toEqual({ current: 0, longest: 0, lastActiveDate: null });
  });

  it("shows the stored streak as-is when the user was active today", async () => {
    findStreakByUserId.mockResolvedValue({
      currentStreak: 7,
      longestStreak: 9,
      lastActiveDate: new Date(Date.UTC(2026, 0, 10)) // today
    });

    const result = await getUserStreak("user-1");

    expect(result).toEqual({ current: 7, longest: 9, lastActiveDate: "2026-01-10" });
  });

  it("shows the stored streak as-is when the user was active yesterday (still current — they have today left)", async () => {
    findStreakByUserId.mockResolvedValue({
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDate: new Date(Date.UTC(2026, 0, 9)) // yesterday
    });

    const result = await getUserStreak("user-1");

    expect(result.current).toBe(3);
  });

  it("honestly projects current to 0 (never a stale stored value) once 2+ calendar days have passed, while longest remains a permanent fact", async () => {
    findStreakByUserId.mockResolvedValue({
      currentStreak: 12, // stale — the write path would have already reset this on next solve, but no solve has happened yet
      longestStreak: 12,
      lastActiveDate: new Date(Date.UTC(2026, 0, 5)) // 5 days ago
    });

    const result = await getUserStreak("user-1");

    expect(result.current).toBe(0);
    expect(result.longest).toBe(12);
    // This is a pure projection — the read path must never write.
    // (No repository write function is even imported here, so a
    // regression that tried to "fix" the stale row on read would fail
    // to compile/mock, not just fail an assertion.)
  });

  it("never exposes a lapse-length/days-missed field — a 2-day and a 200-day-old lastActiveDate both project to current 0 with no distinguishing signal beyond the date itself", async () => {
    findStreakByUserId.mockResolvedValue({
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: new Date(Date.UTC(2025, 5, 1)) // long ago
    });

    const result = await getUserStreak("user-1");

    expect(result.current).toBe(0);
    expect(Object.keys(result).sort()).toEqual(["current", "lastActiveDate", "longest"]);
  });
});

describe("getCurrentStreakSnapshot (used by Progression for idempotent-repeat-solve and unmark)", () => {
  it("returns the same honest current/longest values without the response envelope's lastActiveDate", async () => {
    findStreakByUserId.mockResolvedValue({
      currentStreak: 4,
      longestStreak: 8,
      lastActiveDate: new Date(Date.UTC(2026, 0, 10))
    });

    const result = await getCurrentStreakSnapshot("user-1");

    expect(result).toEqual({ current: 4, longest: 8 });
  });
});
