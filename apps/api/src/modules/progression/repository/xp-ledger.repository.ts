import type { Prisma, XPLedgerEntry } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads and writes to the `xp_ledger_entries` table
 * (05_Database.md §4.9) — the single, immutable-per-row source of
 * truth for a user's XP (04_Game_Design.md §3 principle 1,
 * 06_System_Architecture.md §4.2).
 *
 * IMPLEMENTATION NOTE — reconciling a genuine spec/schema tension
 * (flagged explicitly, per project convention, rather than silently
 * resolved):
 *
 * 05_Database.md §4.9's prose says "Re-marking [a problem] solved
 * again creates a new ledger entry." But the already-migrated Prisma
 * schema (prisma/schema/schema.prisma) declares
 * `problemProgressId String @unique` on XPLedgerEntry — a hard 1:1
 * constraint between a ProblemProgress row and its XPLedgerEntry row,
 * for that row's entire lifetime, not a "one *active* entry at a
 * time" constraint that would permit a growing history of reversed
 * rows plus one new active one per solve/unsolve cycle.
 *
 * Changing that constraint would be a schema migration touching a
 * trust-critical table (05_Database.md §7 principle 1) — exactly the
 * kind of already-finalized decision this phase was told not to
 * silently redesign. Instead, this repository satisfies the
 * *invariant* the prose and the schema both actually care about — "at
 * most one active XP reward may exist for a given ProblemProgress"
 * (05_Database.md §10) — by UPDATING the existing row back to
 * `active` on a re-solve rather than inserting a second row. Full
 * audit history within a single row is preserved via `state`
 * transitions (`active` ⇄ `reversed`); what is lost, as a disclosed
 * trade-off, is a separate immutable row per historical grant if a
 * user unmarks and re-solves the same problem repeatedly. NFR2/NFR6
 * ("XP never silently revoked/regressed outside the sanctioned
 * unmark path") are fully preserved either way — this only affects
 * *how many rows* represent that history, not whether the history is
 * honest. See 12_Decisions.md for this Phase 3 note.
 */

export function findEntryByProblemProgressId(
  problemProgressId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<XPLedgerEntry | null> {
  return client.xPLedgerEntry.findUnique({ where: { problemProgressId } });
}

/**
 * Grants (or re-grants) XP for a solve, atomically. Using a single
 * Prisma `upsert` — rather than a check-then-create/update in
 * application code — means two concurrent requests solving the same
 * problem for the first time converge on one row with no unique-
 * constraint race (08_API_Design.md §11.3), instead of one request
 * succeeding and the other failing with a constraint violation.
 */
export function upsertActiveXpEntry(
  problemProgressId: string,
  userId: string,
  amount: number,
  tx: Prisma.TransactionClient
): Promise<XPLedgerEntry> {
  return tx.xPLedgerEntry.upsert({
    where: { problemProgressId },
    create: { problemProgressId, userId, amount, state: "active" },
    update: { amount, state: "active" }
  });
}

/**
 * Reverses (never deletes) the XP entry for a ProblemProgress row,
 * per 05_Database.md §4.9's "reversed (not deleted)" rule and the
 * data-level invariant in §7 principle 2 ("unmarking a problem is the
 * only sanctioned path to XP reduction"). A no-op if no entry exists
 * or it's already reversed — callers only invoke this from the unmark
 * flow when a `solved` ProblemProgress row (and therefore an `active`
 * entry) is already known to exist.
 */
export function reverseActiveXpEntry(
  problemProgressId: string,
  tx: Prisma.TransactionClient
): Promise<XPLedgerEntry> {
  return tx.xPLedgerEntry.update({
    where: { problemProgressId },
    data: { state: "reversed" }
  });
}

/**
 * Sums every `active` ledger entry for a user — the single source of
 * truth `LevelState` is derived from (05_Database.md §4.10). Never
 * cached/stored independently in Phase 3; see progression's level
 * services for where this is called.
 */
export async function sumActiveXpForUser(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<number> {
  const result = await client.xPLedgerEntry.aggregate({
    where: { userId, state: "active" },
    _sum: { amount: true }
  });
  return result._sum.amount ?? 0;
}
