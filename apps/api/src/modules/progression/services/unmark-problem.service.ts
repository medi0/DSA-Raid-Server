import type { SolveEventResponse } from "@dsa-raid/schemas";
import { prisma } from "../../../db/prisma-client";
import { resolveEnrolledProblem } from "../../roadmap-content";
import { findProgressByUserAndProblem, markProgressUnsolved } from "../repository/problem-progress.repository";
import { reverseActiveXpEntry, sumActiveXpForUser } from "../repository/xp-ledger.repository";
import { toSolveEventResponse } from "../types/progression.types";

/**
 * DELETE /problems/{problemId}/progress (08_API_Design.md §7.3) — the
 * reversal flow (FR4). Per 06_System_Architecture.md §8.1, this does
 * NOT touch StreakState, DailyActivityRecord, or UserAchievement —
 * those modules don't exist yet in Phase 3, and even once they do,
 * the module boundary rule means only Habit Engine/Achievements ever
 * write their own tables (06_System_Architecture.md §4.2).
 *
 * IDEMPOTENCY (08_API_Design.md §11.2): unmarking a problem that was
 * never solved, or is already unsolved, is a no-op — no transaction,
 * no write — returning the current unsolved state. `xpGranted` is
 * always `0` here (unmarking grants nothing; it reduces XP, which
 * this response shape doesn't have a dedicated field for — `totalXp`
 * itself reflects the reduction).
 */
export async function unmarkProblem(
  userId: string,
  problemId: string
): Promise<SolveEventResponse> {
  await resolveEnrolledProblem(userId, problemId); // 404/422 per the same rules as solve

  const existing = await findProgressByUserAndProblem(userId, problemId);

  if (!existing || existing.status === "unsolved") {
    const totalXp = await sumActiveXpForUser(userId);
    return toSolveEventResponse({
      problemId,
      status: "unsolved",
      xpGranted: 0,
      totalXp
    });
  }

  const totalXp = await prisma.$transaction(async (tx) => {
    await reverseActiveXpEntry(existing.id, tx);
    await markProgressUnsolved(userId, problemId, tx);
    return sumActiveXpForUser(userId, tx);
  });

  return toSolveEventResponse({
    problemId,
    status: "unsolved",
    xpGranted: 0,
    totalXp
  });
}
