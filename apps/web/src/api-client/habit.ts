import type { StreakStateResponse, DailyTargetResponse } from "@dsa-raid/schemas";
import { apiFetch } from "./http";

/**
 * Habit resource group (08_API_Design.md §4, §7.4) — streaks and the
 * daily target. Same token-passing convention as session.ts/
 * progress.ts. Read-only: no write endpoint exists here, since Habit
 * Engine's writes happen only as a side effect of the core loop
 * (progress.ts's markProblemSolved), never a directly client-callable
 * mutation (06_System_Architecture.md §4.2).
 */

/** GET /users/me/streak */
export function getMyStreak(token: string): Promise<StreakStateResponse> {
  return apiFetch<StreakStateResponse>("/users/me/streak", token, { method: "GET" });
}

/** GET /users/me/daily-target */
export function getMyDailyTarget(token: string): Promise<DailyTargetResponse> {
  return apiFetch<DailyTargetResponse>("/users/me/daily-target", token, { method: "GET" });
}
