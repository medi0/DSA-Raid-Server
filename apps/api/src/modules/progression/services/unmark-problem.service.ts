import type { SolveEventResponse } from "@dsa-raid/schemas";
import { prisma } from "../../../db/prisma-client";
import { resolveEnrolledProblem } from "../../roadmap-content";
import { getCurrentStreakSnapshot } from "../../habit-engine";
import { findProgressByUserAndProblem, markProgressUnsolved } from "../repository/problem-progress.repository";
import { reverseActiveXpEntry, sumActiveXpForUser } from "../repository/xp-ledger.repository";
import { toSolveEventResponse } from "../types/progression.types";

/**
 * DELETE /problems/{problemId}/progress (08_API_Design.md §7.3) — the
 * reversal flow (FR4). Per 06_System_Architecture.md §8.1, this does
 * NOT touch StreakState, DailyActivityRecord, or UserAchievement.
 * PHASE 4: Habit Engine now exists, and this rule is enforced exactly
 * as it always was — the module boundary rule means only Habit
 * Engine/Achievements ever write their own tables
 * (06_System_Architecture.md §4.2), so this flow only ever calls
 * habit-engine's READ-ONLY accessor (getCurrentStreakSnapshot) to
 * populate the response's `streak` field with the caller's real,
 * unaffected streak — never recordSolveActivity. Unmarking a problem
 * a user solved earlier today does not "undo" today's daily-target
 * credit or reverse a streak that already advanced; per the
 * non-punitive design (04_Game_Design.md §6-7), that would be a
 * novel, undocumented form of punishment this project explicitly
 * rejects.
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
    const streak = await getCurrentStreakSnapshot(userId);
    return toSolveEventResponse({
      problemId,
      status: "unsolved",
      xpGranted: 0,
      totalXp,
      streak
    });
  }

  const totalXp = await prisma.$transaction(async (tx) => {
    await reverseActiveXpEntry(existing.id, tx);
    await markProgressUnsolved(userId, problemId, tx);
    return sumActiveXpForUser(userId, tx);
  });

  const streak = await getCurrentStreakSnapshot(userId);

  return toSolveEventResponse({
    problemId,
    status: "unsolved",
    xpGranted: 0,
    totalXp,
    streak
  });
}
