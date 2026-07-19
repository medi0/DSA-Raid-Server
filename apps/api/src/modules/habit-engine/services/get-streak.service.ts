import type { StreakStateResponse } from "@dsa-raid/schemas";
import { currentCalendarDateUTC, calendarDaysBetween } from "../../../shared/time";
import { findStreakByUserId } from "../repository/streak-state.repository";
import { toStreakStateResponse } from "../types/habit-engine.types";

/**
 * GET /users/me/streak (08_API_Design.md §7.4, FR9/FR10/FR12).
 *
 * DESIGN NOTE — resolves a second Phase-4-scoped open question
 * (09_Tech_Stack.md § Open Questions: "scheduled streak-boundary
 * evaluation vs. on-read evaluation... not resolved"):
 *
 * DECISION: no scheduled sweep job. The stored StreakState row is
 * only ever advanced/reset by recordSolveActivity.service.ts, which
 * runs on a solve — so between solves, `currentStreak` in the
 * database can go stale (e.g. still reads "5" for a user who lapsed
 * three days ago and hasn't solved anything since). Writing a
 * BullMQ-scheduled nightly job to eagerly reset every lapsed user's
 * row was considered and rejected for MVP: it is unnecessary
 * complexity (09_Tech_Stack.md Selection Principle 7 — "defer
 * complexity until evidence") purely to keep a value honest that this
 * READ path can already compute honestly on demand, with no side
 * effect, for the one place it's actually displayed.
 *
 * This function therefore performs the same day-gap check
 * recordSolveActivity's pure function uses (calendarDaysBetween), but
 * READ-ONLY: if two or more calendar days have passed since
 * `lastActiveDate`, the streak has lapsed and this returns `current:
 * 0` — never the stale stored value — while `longest` (a permanent
 * historical fact per 05_Database.md §4.11) is always returned
 * as-is. This satisfies NFR6/Design Principle #7 (no fabricated or
 * stale progress signal shown to the user) without any database
 * write, keeping GET requests side-effect-free per REST convention
 * and 08_API_Design.md §6.1. The stored row itself is only ever
 * corrected to match on the user's next actual solve — which is
 * harmless, since recordSolveActivity's own gap-based logic computes
 * the identical "any lapse >= 2 days resets to 1" outcome
 * independently, regardless of what the row said beforehand.
 *
 * A day-gap of 0 or 1 is NOT a lapse (the user was active today, or
 * was active yesterday and still has today to extend it) — the
 * stored value is shown as-is in both cases, matching
 * recordSolveActivity's own definition of "still current."
 */
export async function getUserStreak(userId: string): Promise<StreakStateResponse> {
  const stored = await findStreakByUserId(userId);

  if (!stored || stored.lastActiveDate === null) {
    return toStreakStateResponse({ current: 0, longest: stored?.longestStreak ?? 0, lastActiveDate: null });
  }

  const today = currentCalendarDateUTC();
  const gap = calendarDaysBetween(stored.lastActiveDate, today);
  const hasLapsed = gap >= 2;

  return toStreakStateResponse({
    current: hasLapsed ? 0 : stored.currentStreak,
    longest: stored.longestStreak,
    lastActiveDate: stored.lastActiveDate
  });
}

/**
 * Read-only accessor used by Progression (solve-problem.service.ts /
 * unmark-problem.service.ts) to populate the `streak` field of the
 * solve-event response WITHOUT advancing anything — used for the
 * idempotent-repeat-solve branch and the entire unmark/reversal flow,
 * both of which must reflect the caller's real current streak without
 * ever mutating it (06_System_Architecture.md §8.1: unmark "does NOT
 * touch StreakState... those tables"). Returns the same honest,
 * lapse-projected shape as getUserStreak, just without the response
 * envelope's `lastActiveDate` field the HTTP route doesn't need here.
 */
export async function getCurrentStreakSnapshot(
  userId: string
): Promise<{ current: number; longest: number }> {
  const { current, longest } = await getUserStreak(userId);
  return { current, longest };
}
