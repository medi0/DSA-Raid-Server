import type { DailyTargetResponse } from "@dsa-raid/schemas";
import { currentCalendarDateUTC } from "../../../shared/time";
import { findActivityByUserAndDate } from "../repository/daily-activity.repository";
import { toDailyTargetResponse } from "../types/habit-engine.types";

/**
 * GET /users/me/daily-target (08_API_Design.md §7.4, FR11). A user
 * with no solves yet today has no DailyActivityRecord row at all
 * (05_Database.md §4.12: "Created/updated as solves occur" — never by
 * a read) — this returns the honest virtual zero state
 * (`solvedCount: 0, targetMet: false`) without creating one, mirroring
 * get-level.route.ts's "a brand-new account's real state is already
 * the correct answer" precedent (P4/P6, 07_UX_Principles.md) rather
 * than treating "no row" as a distinct empty/error state.
 */
export async function getDailyTarget(userId: string): Promise<DailyTargetResponse> {
  const today = currentCalendarDateUTC();
  const record = await findActivityByUserAndDate(userId, today);

  return toDailyTargetResponse({
    date: today,
    solvedCount: record?.solvedCount ?? 0,
    targetMet: record?.targetMet ?? false
  });
}
