import type { Prisma, ProblemProgress } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads and writes to the `problem_progress` table
 * (05_Database.md §4.7) — the core input event of the entire product
 * (04_Game_Design.md §4).
 */

export function findProgressByUserAndProblem(
  userId: string,
  problemId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<ProblemProgress | null> {
  return client.problemProgress.findUnique({
    where: { userId_problemId: { userId, problemId } }
  });
}

/**
 * Creates or updates a ProblemProgress row to `solved`, setting
 * `lastSolvedAt` to now (05_Database.md §4.7 — "Marking solved sets
 * lastSolvedTimestamp to now"). Safe to call whether or not a row
 * already exists (first-ever solve vs. re-solving after an unmark) —
 * both converge on the same `solved` end state, which is what makes
 * this operation idempotent under concurrent calls (08_API_Design.md
 * §11.3).
 */
export function upsertSolvedProgress(
  userId: string,
  problemId: string,
  tx: Prisma.TransactionClient
): Promise<ProblemProgress> {
  const now = new Date();
  return tx.problemProgress.upsert({
    where: { userId_problemId: { userId, problemId } },
    create: { userId, problemId, status: "solved", lastSolvedAt: now },
    update: { status: "solved", lastSolvedAt: now }
  });
}

/**
 * Flips an existing ProblemProgress row to `unsolved`. Per
 * 05_Database.md §4.7, `lastSolvedAt` is left untouched (it remains
 * as inert historical metadata — the row's `status` governs all
 * downstream logic, not the presence/absence of a timestamp).
 * Callers only invoke this when a row is known to exist and be
 * `solved` (see unmark-problem.service.ts) — unmarking a
 * never-touched or already-unsolved problem is a no-op handled at the
 * service layer without a write, per 08_API_Design.md §11.2.
 */
export function markProgressUnsolved(
  userId: string,
  problemId: string,
  tx: Prisma.TransactionClient
): Promise<ProblemProgress> {
  return tx.problemProgress.update({
    where: { userId_problemId: { userId, problemId } },
    data: { status: "unsolved" }
  });
}
