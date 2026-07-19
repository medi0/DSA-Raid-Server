import { prisma } from "../../../db/prisma-client";
import { currentCalendarDateUTC, calendarDaysBetween } from "../../../shared/time";
import { findActivityByUserAndDate, incrementSolvedCountForToday } from "../repository/daily-activity.repository";
import { findOrCreateStreak, upsertStreakState } from "../repository/streak-state.repository";
import { DAILY_TARGET_PROBLEMS } from "./daily-target-rules.service";

export interface StreakSnapshot {
  current: number;
  longest: number;
}

/**
 * Pure streak-continuation function (04_Game_Design.md §6-7,
 * 05_Database.md §4.11) — exported separately so it's unit-testable
 * without a database, mirroring xp-rules.service.ts's
 * levelForTotalXp pattern. Called only when today's daily target has
 * JUST been met for the first time today (see recordSolveActivity
 * below) — i.e. exactly once per user per calendar day, never per
 * solve.
 *
 * Non-punitive rules, applied identically regardless of prior streak
 * length (this is the whole point — see ADR-005 in 12_Decisions.md):
 *   - No prior activity at all (lastActiveDate === null): start at 1.
 *   - Exactly one calendar day since last active (gap === 1): the
 *     streak continues, +1.
 *   - Any lapse of two or more days (gap >= 2): reset to 1, exactly
 *     as if this were day one — a 2-day gap and a 2-month gap are
 *     deliberately indistinguishable here, per 05_Database.md §4.11's
 *     explicit exclusion of a lapse-length field.
 *   - gap === 0 or negative (clock skew, or a caller bug invoking
 *     this twice for the same day): defensively a no-op on the
 *     streak count — this function is not the source of truth for
 *     "should the streak advance today," recordSolveActivity's
 *     already-met-today guard is, so this branch should be
 *     unreachable in practice but must never corrupt state if it is.
 */
export function computeNextStreakState(
  previous: {
    currentStreak: number;
    longestStreak: number;
    lastActiveDate: Date | null;
    streakStartDate: Date | null;
  },
  today: Date
): { currentStreak: number; longestStreak: number; lastActiveDate: Date; streakStartDate: Date } {
  if (previous.lastActiveDate === null) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(previous.longestStreak, 1),
      lastActiveDate: today,
      streakStartDate: today
    };
  }

  const gap = calendarDaysBetween(previous.lastActiveDate, today);

  if (gap === 1) {
    const currentStreak = previous.currentStreak + 1;
    return {
      currentStreak,
      longestStreak: Math.max(previous.longestStreak, currentStreak),
      lastActiveDate: today,
      // A continuing streak keeps its original start date — falls back
      // to the prior lastActiveDate only in the defensive case where a
      // streakStartDate was somehow never recorded (should not happen
      // once findOrCreateStreak always initializes it, but this keeps
      // the function total rather than throwing on unexpected input).
      streakStartDate: previous.streakStartDate ?? previous.lastActiveDate
    };
  }

  if (gap >= 2) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(previous.longestStreak, 1),
      lastActiveDate: today,
      streakStartDate: today
    };
  }

  // gap <= 0: defensive no-op, still refreshes lastActiveDate to today
  // so a same-day re-entry never regresses it, but touches nothing else.
  return {
    currentStreak: previous.currentStreak,
    longestStreak: previous.longestStreak,
    lastActiveDate: today,
    streakStartDate: previous.streakStartDate ?? previous.lastActiveDate
  };
}

/**
 * Called by Progression (solve-problem.service.ts) as the "notify
 * solve event" step of 06_System_Architecture.md §8's sequence
 * diagram — a SEPARATE, sequential operation after Progression's own
 * ProblemProgress + XPLedgerEntry transaction has already committed,
 * exactly as that diagram draws it (P writes → P notifies H → H
 * writes its own tables), not one merged cross-module transaction.
 * This is the module-boundary write-isolation rule
 * (06_System_Architecture.md §4.2) applied literally: Habit Engine is
 * the only module that ever writes StreakState/DailyActivityRecord,
 * so it must run its own transaction rather than being handed
 * Progression's `tx` client.
 *
 * DISCLOSED TRADE-OFF: because these are two separate transactions,
 * XP can in principle be committed while this call then fails (e.g.
 * a transient DB error) — the request fails with an honest 5xx
 * (06_System_Architecture.md §14 principle 1: never silently paper
 * over a failure) rather than returning a response missing the
 * streak field it's contractually required to include
 * (08_API_Design.md §6.2). The user's XP is never lost or rolled
 * back by this — a retry of the same solve is safe and idempotent
 * (08_API_Design.md §11.1) and will correctly resume from here. This
 * mirrors the already-accepted pattern of resolveEnrolledProblem
 * being its own DB round-trip outside Progression's transaction.
 *
 * MUST be called at most once per genuine new solve (never for an
 * idempotent repeat-solve or an unmark) — Progression's
 * solve-problem.service.ts enforces this by only calling it on its
 * "real, new solve" branch. This function has no independent way to
 * detect "was this call itself a duplicate" beyond the daily-target
 * already-met guard below, which handles the *streak* correctly for
 * repeats but would still double-count `solvedCount` if mis-called —
 * see incrementSolvedCountForToday's caller contract.
 */
export async function recordSolveActivity(userId: string): Promise<StreakSnapshot> {
  const today = currentCalendarDateUTC();

  // Read BEFORE the transaction to capture whether today's target was
  // already met by an earlier solve this same day — this is what
  // distinguishes "first qualifying solve of the day" (advances the
  // streak) from "just another solve on an already-qualifying day"
  // (daily count still ticks up; streak must not advance twice).
  const existingDaily = await findActivityByUserAndDate(userId, today);
  const alreadyMetToday = existingDaily?.targetMet ?? false;

  return prisma.$transaction(async (tx) => {
    const updatedDaily = await incrementSolvedCountForToday(
      userId,
      today,
      DAILY_TARGET_PROBLEMS,
      tx
    );

    const justMetTargetForFirstTimeToday = !alreadyMetToday && updatedDaily.targetMet;

    if (!justMetTargetForFirstTimeToday) {
      const stored = await findOrCreateStreak(userId, tx);
      return { current: stored.currentStreak, longest: stored.longestStreak };
    }

    const previousStreak = await findOrCreateStreak(userId, tx);
    const next = computeNextStreakState(
      {
        currentStreak: previousStreak.currentStreak,
        longestStreak: previousStreak.longestStreak,
        lastActiveDate: previousStreak.lastActiveDate,
        streakStartDate: previousStreak.streakStartDate
      },
      today
    );
    const saved = await upsertStreakState(userId, next, tx);
    return { current: saved.currentStreak, longest: saved.longestStreak };
  });
}
