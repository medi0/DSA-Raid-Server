import { describe, it, expect, vi, beforeEach } from "vitest";

const incrementSolvedCountForToday = vi.fn();
const findOrCreateStreak = vi.fn();
const upsertStreakState = vi.fn();

vi.mock("../repository/daily-activity.repository", () => ({
  incrementSolvedCountForToday: (...args: unknown[]) => incrementSolvedCountForToday(...args)
}));

vi.mock("../repository/streak-state.repository", () => ({
  findOrCreateStreak: (...args: unknown[]) => findOrCreateStreak(...args),
  upsertStreakState: (...args: unknown[]) => upsertStreakState(...args)
}));

// Same pattern as progression's own service tests: $transaction just
// runs the callback with a stand-in client, since the individual
// repository calls above are already mocked.
vi.mock("../../../db/prisma-client", () => ({
  prisma: { $transaction: (fn: (tx: unknown) => unknown) => fn({}) }
}));

import { recordSolveActivity, computeNextStreakState } from "./record-solve-activity.service";

describe("computeNextStreakState (pure, 04_Game_Design.md §6-7)", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 0, n)); // Jan n, 2026 UTC

  it("starts a brand-new user (no prior activity) at streak 1", () => {
    const next = computeNextStreakState(
      { currentStreak: 0, longestStreak: 0, lastActiveDate: null, streakStartDate: null },
      day(10)
    );
    expect(next).toMatchObject({ currentStreak: 1, longestStreak: 1, streakStartDate: day(10) });
  });

  it("continues an existing streak by +1 on the very next consecutive calendar day", () => {
    const next = computeNextStreakState(
      { currentStreak: 4, longestStreak: 4, lastActiveDate: day(10), streakStartDate: day(7) },
      day(11)
    );
    expect(next.currentStreak).toBe(5);
    expect(next.longestStreak).toBe(5);
    // The streak's original start date is preserved across a continuation.
    expect(next.streakStartDate).toEqual(day(7));
  });

  it("resets to 1 (not 0, not an error) after a 2-day lapse", () => {
    const next = computeNextStreakState(
      { currentStreak: 10, longestStreak: 10, lastActiveDate: day(1), streakStartDate: day(1) },
      day(3)
    );
    expect(next.currentStreak).toBe(1);
    // Longest streak is a permanent historical fact — never reduced by a lapse.
    expect(next.longestStreak).toBe(10);
    expect(next.streakStartDate).toEqual(day(3));
  });

  it("a 2-month lapse resets to exactly 1 — identical outcome to a 2-day lapse (non-punitive: lapse length is never differentiated)", () => {
    const twoDayLapse = computeNextStreakState(
      { currentStreak: 7, longestStreak: 7, lastActiveDate: day(1), streakStartDate: day(1) },
      day(3)
    );
    const twoMonthLapse = computeNextStreakState(
      { currentStreak: 7, longestStreak: 7, lastActiveDate: day(1), streakStartDate: day(1) },
      new Date(Date.UTC(2026, 2, 1)) // ~2 months later
    );
    expect(twoDayLapse.currentStreak).toBe(twoMonthLapse.currentStreak);
    expect(twoDayLapse.currentStreak).toBe(1);
  });

  it("raises longestStreak only when the new current streak exceeds the prior record", () => {
    const next = computeNextStreakState(
      { currentStreak: 2, longestStreak: 20, lastActiveDate: day(10), streakStartDate: day(9) },
      day(11)
    );
    expect(next.currentStreak).toBe(3);
    expect(next.longestStreak).toBe(20); // unchanged — 3 does not beat the historical 20
  });

  it("gap <= 0 (defensive/clock-skew case) leaves the streak count untouched but still refreshes lastActiveDate", () => {
    const next = computeNextStreakState(
      { currentStreak: 6, longestStreak: 6, lastActiveDate: day(10), streakStartDate: day(5) },
      day(10) // same day
    );
    expect(next.currentStreak).toBe(6);
    expect(next.longestStreak).toBe(6);
    expect(next.lastActiveDate).toEqual(day(10));
  });
});

describe("recordSolveActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("advances the streak when StreakState's own lastActiveDate is not today (first-ever activity)", async () => {
    incrementSolvedCountForToday.mockResolvedValue({ solvedCount: 1, targetMet: true });
    findOrCreateStreak.mockResolvedValue({
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      streakStartDate: null
    });
    upsertStreakState.mockResolvedValue({ currentStreak: 1, longestStreak: 1 });

    const result = await recordSolveActivity("user-1");

    expect(upsertStreakState).toHaveBeenCalled();
    expect(result).toEqual({ current: 1, longest: 1 });
  });

  it("advances the streak by +1 when lastActiveDate is exactly yesterday, regardless of what DailyActivityRecord says (the bug this test guards against)", async () => {
    const today = new Date();
    const yesterday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 1));

    // Simulates the exact scenario that previously broke: today's
    // DailyActivityRecord already reflects an earlier real solve
    // (targetMet true from the very first increment), but StreakState
    // itself has not yet been advanced for today.
    incrementSolvedCountForToday.mockResolvedValue({ solvedCount: 3, targetMet: true });
    findOrCreateStreak.mockResolvedValue({
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: yesterday,
      streakStartDate: yesterday
    });
    upsertStreakState.mockResolvedValue({ currentStreak: 2, longestStreak: 2 });

    const result = await recordSolveActivity("user-1");

    expect(upsertStreakState).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ currentStreak: 2, longestStreak: 2 }),
      {}
    );
    expect(result).toEqual({ current: 2, longest: 2 });
  });

  it("resets the streak to 1 (preserving longest) when lastActiveDate is 2+ days ago — the lapse-and-return case", async () => {
    const today = new Date();
    const fourDaysAgo = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 4));

    incrementSolvedCountForToday.mockResolvedValue({ solvedCount: 1, targetMet: true });
    findOrCreateStreak.mockResolvedValue({
      currentStreak: 2,
      longestStreak: 2,
      lastActiveDate: fourDaysAgo,
      streakStartDate: fourDaysAgo
    });
    upsertStreakState.mockResolvedValue({ currentStreak: 1, longestStreak: 2 });

    const result = await recordSolveActivity("user-1");

    expect(upsertStreakState).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ currentStreak: 1, longestStreak: 2 }),
      {}
    );
    expect(result).toEqual({ current: 1, longest: 2 });
  });

  it("does NOT re-advance the streak when lastActiveDate is already today (a second solve on the same day)", async () => {
    const today = new Date();
    const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

    incrementSolvedCountForToday.mockResolvedValue({ solvedCount: 2, targetMet: true });
    findOrCreateStreak.mockResolvedValue({
      currentStreak: 5,
      longestStreak: 5,
      lastActiveDate: todayUTC,
      streakStartDate: todayUTC
    });

    const result = await recordSolveActivity("user-1");

    expect(upsertStreakState).not.toHaveBeenCalled();
    expect(result).toEqual({ current: 5, longest: 5 });
  });

  it("a solve that does not yet meet the (future-configurable) target leaves the streak untouched even if lastActiveDate is stale", async () => {
    const today = new Date();
    const twoDaysAgo = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 2));

    incrementSolvedCountForToday.mockResolvedValue({ solvedCount: 1, targetMet: false }); // target > 1 scenario
    findOrCreateStreak.mockResolvedValue({
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDate: twoDaysAgo,
      streakStartDate: twoDaysAgo
    });

    const result = await recordSolveActivity("user-1");

    expect(upsertStreakState).not.toHaveBeenCalled();
    expect(result).toEqual({ current: 3, longest: 3 });
  });
});
