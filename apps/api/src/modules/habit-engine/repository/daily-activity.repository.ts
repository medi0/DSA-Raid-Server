import type { Prisma, DailyActivityRecord } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads and writes to the `daily_activity_records` table
 * (05_Database.md §4.12) — one row per (user, calendar day), the
 * authoritative signal driving streak continuation. `date` is always
 * a value produced by shared/time.ts's currentCalendarDateUTC(), the
 * single canonical "calendar day" definition (06_System_Architecture.md
 * §13) — this repository never derives its own notion of "today".
 */

export function findActivityByUserAndDate(
  userId: string,
  date: Date,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<DailyActivityRecord | null> {
  return client.dailyActivityRecord.findUnique({
    where: { userId_date: { userId, date } }
  });
}

/**
 * Increments today's solved count by 1 and recomputes `targetMet`
 * against `target`, creating the row if this is the first solve of
 * the day (05_Database.md §4.12 lifecycle: "Created/updated as solves
 * occur throughout a day").
 *
 * Two steps inside the caller's transaction — an atomic relative
 * `increment` first (so two concurrent solves on the same day
 * converge correctly instead of racing on a stale in-memory count,
 * mirroring xp-ledger.repository's upsertActiveXpEntry precedent),
 * then a second write setting `targetMet` from the now-authoritative
 * post-increment count. This is deliberately NOT collapsed into one
 * upsert with a hardcoded `targetMet: true` on the update branch —
 * that would only be correct for MVP's fixed target of exactly 1
 * (`count >= 1` is trivially true after any increment) and would
 * silently miscompute once 03_Features.md §4.5's configurable daily
 * goal (target > 1) ships in V1.1, which this function's `target`
 * parameter is already written to support without a signature change
 * (05_Database.md §4.12: "the natural extension point... without
 * changing this entity's shape").
 */
export async function incrementSolvedCountForToday(
  userId: string,
  date: Date,
  target: number,
  tx: Prisma.TransactionClient
): Promise<DailyActivityRecord> {
  const incremented = await tx.dailyActivityRecord.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, solvedCount: 1, targetMet: false },
    update: { solvedCount: { increment: 1 } }
  });

  const targetMet = incremented.solvedCount >= target;
  if (targetMet === incremented.targetMet) return incremented;

  return tx.dailyActivityRecord.update({
    where: { userId_date: { userId, date } },
    data: { targetMet }
  });
}
