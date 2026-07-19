import type { StreakState } from "@prisma/client";
import type { StreakStateResponse, DailyTargetResponse } from "@dsa-raid/schemas";
import { DAILY_TARGET_PROBLEMS } from "../services/daily-target-rules.service";

/**
 * Maps Prisma rows to the composed, public-safe response shapes
 * (08_API_Design.md §6.2), mirroring roadmap-content/types and
 * progression/types's identical pattern.
 */

/** ISO calendar-date string (YYYY-MM-DD), never a full timestamp — dates here are day-granular by design (shared/time.ts). */
function toDateOnlyString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function toStreakStateResponse(params: {
  current: number;
  longest: number;
  lastActiveDate: Date | null;
}): StreakStateResponse {
  return {
    current: params.current,
    longest: params.longest,
    lastActiveDate: params.lastActiveDate ? toDateOnlyString(params.lastActiveDate) : null
  };
}

/** Convenience overload for callers that already have a raw StreakState row and no read-time projection to apply. */
export function toStreakStateResponseFromRow(streak: StreakState): StreakStateResponse {
  return toStreakStateResponse({
    current: streak.currentStreak,
    longest: streak.longestStreak,
    lastActiveDate: streak.lastActiveDate
  });
}

export function toDailyTargetResponse(params: {
  date: Date;
  solvedCount: number;
  targetMet: boolean;
}): DailyTargetResponse {
  return {
    date: toDateOnlyString(params.date),
    solvedCount: params.solvedCount,
    target: DAILY_TARGET_PROBLEMS,
    targetMet: params.targetMet
  };
}
