import type { SolveEventResponse } from "@dsa-raid/schemas";
import { prisma } from "../../../db/prisma-client";
import { resolveEnrolledProblem } from "../../roadmap-content";
import { recordSolveActivity, getCurrentStreakSnapshot } from "../../habit-engine";
import { findProgressByUserAndProblem, upsertSolvedProgress } from "../repository/problem-progress.repository";
import { upsertActiveXpEntry, sumActiveXpForUser } from "../repository/xp-ledger.repository";
import { xpForDifficulty } from "./xp-rules.service";
import { toSolveEventResponse } from "../types/progression.types";

/**
 * POST /problems/{problemId}/progress (08_API_Design.md §7.3) — the
 * core loop's primary endpoint. Implements the synchronous flow from
 * 06_System_Architecture.md §8: validate → write ProblemProgress +
 * XPLedgerEntry in one transaction → return the composed result.
 *
 * IDEMPOTENCY (08_API_Design.md §11.1, the contract's highest-stakes
 * idempotency case): if the problem is already `solved`, this
 * short-circuits before opening a transaction — no new XPLedgerEntry,
 * no duplicate work. `xpGranted` on this repeat-call response is `0`
 * (nothing NEW was granted by *this* call), while `status`/`totalXp`/
 * `level` still reflect the real, correct current state — this is a
 * deliberate reading of 08_API_Design.md §11.1's "same successful
 * shape as the original call," chosen because it can never be
 * mistaken for double-crediting XP (a judgment call, flagged here and
 * in the Phase 3 summary rather than silently assumed).
 *
 * A first-time solve still runs its write inside a transaction even
 * though the pre-check found no existing `solved` row, because two
 * concurrent first-time solves of the same problem are possible
 * (08_API_Design.md §11.3) — the writes themselves
 * (upsertSolvedProgress, upsertActiveXpEntry) are both safe to run
 * redundantly to the same end state, so this race is handled at the
 * data layer, not by locking here.
 */
export async function solveProblem(
  userId: string,
  problemId: string
): Promise<SolveEventResponse> {
  const problem = await resolveEnrolledProblem(userId, problemId);
  const existing = await findProgressByUserAndProblem(userId, problemId);

  if (existing?.status === "solved") {
    const totalXp = await sumActiveXpForUser(userId);
    // Read-only: an idempotent repeat call must not advance the
    // streak or daily count a second time (06_System_Architecture.md
    // §8.1's write-isolation rule extends naturally to "don't
    // re-notify Habit Engine for an event that already happened").
    const streak = await getCurrentStreakSnapshot(userId);
    return toSolveEventResponse({
      problemId,
      status: "solved",
      xpGranted: 0,
      totalXp,
      streak
    });
  }

  const xpAmount = xpForDifficulty(problem.difficulty);

  const totalXp = await prisma.$transaction(async (tx) => {
    const progress = await upsertSolvedProgress(userId, problemId, tx);
    await upsertActiveXpEntry(progress.id, userId, xpAmount, tx);
    return sumActiveXpForUser(userId, tx);
  });

  // Phase 4: notify Habit Engine of the genuine new solve
  // (06_System_Architecture.md §8's "P->>H: Notify solve event" step)
  // — a separate, sequential call AFTER Progression's own transaction
  // has committed, per that diagram and the module write-isolation
  // rule (see record-solve-activity.service.ts's header comment for
  // the full rationale and disclosed trade-off).
  const streak = await recordSolveActivity(userId);

  return toSolveEventResponse({
    problemId,
    status: "solved",
    xpGranted: xpAmount,
    totalXp,
    streak
  });
}
