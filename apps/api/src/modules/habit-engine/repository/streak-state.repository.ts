import type { Prisma, StreakState } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads and writes to the `streak_states` table (05_Database.md
 * §4.11). Per 06_System_Architecture.md §4.2, only Habit Engine's own
 * repository files may touch this table — Progression calls into
 * habit-engine's public interface (index.ts), never this file
 * directly.
 */

export function findStreakByUserId(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<StreakState | null> {
  return client.streakState.findUnique({ where: { userId } });
}

/**
 * Creates a zeroed StreakState if none exists yet, otherwise returns
 * the existing row unchanged. Used by the read path (get-streak) so a
 * brand-new user's "no row yet" state and an existing user's "current
 * 0" state converge on the same honest, real value (P4/P6,
 * 07_UX_Principles.md — no distinct "empty" state from the real
 * zero), without ever fabricating a row on a mere read for a user who
 * has never solved anything (the row is only ever created, lazily, by
 * whichever caller — read or write — reaches it first).
 */
export async function findOrCreateStreak(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<StreakState> {
  const existing = await client.streakState.findUnique({ where: { userId } });
  if (existing) return existing;
  return client.streakState.create({ data: { userId } });
}

/**
 * Overwrites the streak fields to the given values (never a partial
 * increment at the query level — the service layer computes the full
 * next state, per 05_Database.md §4.11's rule that a lapse resets
 * ONLY the current-streak count and never differentiates lapse
 * length; this repository has no opinion on that logic, it only
 * persists whatever the service decided).
 */
export function upsertStreakState(
  userId: string,
  values: {
    currentStreak: number;
    longestStreak: number;
    lastActiveDate: Date;
    streakStartDate: Date;
  },
  tx: Prisma.TransactionClient
): Promise<StreakState> {
  return tx.streakState.upsert({
    where: { userId },
    create: { userId, ...values },
    update: values
  });
}
