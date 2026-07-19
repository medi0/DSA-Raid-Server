import { describe, it, expect, vi, beforeEach } from "vitest";

const resolveEnrolledProblem = vi.fn();
const recordSolveActivity = vi.fn();
const getCurrentStreakSnapshot = vi.fn();
const findProgressByUserAndProblem = vi.fn();
const upsertSolvedProgress = vi.fn();
const upsertActiveXpEntry = vi.fn();
const sumActiveXpForUser = vi.fn();

// Progression reads Roadmap Content only via its public interface
// (06_System_Architecture.md §4.2) — mocked at that boundary, exactly
// mirroring how roadmap-content's own service tests mock
// roadmap-enrollment.repository.
vi.mock("../../roadmap-content", () => ({
  resolveEnrolledProblem: (...args: unknown[]) => resolveEnrolledProblem(...args)
}));

// Phase 4: Progression notifies Habit Engine of a genuine new solve
// (recordSolveActivity) or reads a snapshot for an idempotent repeat
// (getCurrentStreakSnapshot) — mocked at the same module-boundary
// point as roadmap-content above, never at the repository level.
vi.mock("../../habit-engine", () => ({
  recordSolveActivity: (...args: unknown[]) => recordSolveActivity(...args),
  getCurrentStreakSnapshot: (...args: unknown[]) => getCurrentStreakSnapshot(...args)
}));

vi.mock("../repository/problem-progress.repository", () => ({
  findProgressByUserAndProblem: (...args: unknown[]) =>
    findProgressByUserAndProblem(...args),
  upsertSolvedProgress: (...args: unknown[]) => upsertSolvedProgress(...args)
}));

vi.mock("../repository/xp-ledger.repository", () => ({
  upsertActiveXpEntry: (...args: unknown[]) => upsertActiveXpEntry(...args),
  sumActiveXpForUser: (...args: unknown[]) => sumActiveXpForUser(...args)
}));

// $transaction just runs the callback with a stand-in client, since
// individual repository calls are already mocked above — matches how
// provision-user.service.test.ts (identity) avoids needing a real
// Prisma transaction for a pure unit test.
vi.mock("../../../db/prisma-client", () => ({
  prisma: {
    $transaction: (fn: (tx: unknown) => unknown) => fn({})
  }
}));

// Imported after mocks are registered, per Vitest hoisting semantics.
import { solveProblem } from "./solve-problem.service";

describe("solveProblem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws whatever resolveEnrolledProblem throws (404/422 pass through unchanged)", async () => {
    resolveEnrolledProblem.mockRejectedValue(
      Object.assign(new Error("nope"), { statusCode: 422, code: "VALIDATION_FAILED" })
    );

    await expect(solveProblem("user-1", "problem-1")).rejects.toMatchObject({
      statusCode: 422
    });
    expect(findProgressByUserAndProblem).not.toHaveBeenCalled();
  });

  it("grants difficulty-weighted XP and writes ProblemProgress + XPLedgerEntry on a first-time solve", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1", difficulty: "medium" });
    findProgressByUserAndProblem.mockResolvedValue(null);
    upsertSolvedProgress.mockResolvedValue({ id: "progress-1" });
    upsertActiveXpEntry.mockResolvedValue({ id: "entry-1", amount: 20 });
    sumActiveXpForUser.mockResolvedValue(20);
    recordSolveActivity.mockResolvedValue({ current: 1, longest: 1 });

    const result = await solveProblem("user-1", "problem-1");

    expect(upsertSolvedProgress).toHaveBeenCalledWith("user-1", "problem-1", {});
    expect(upsertActiveXpEntry).toHaveBeenCalledWith("progress-1", "user-1", 20, {});
    // A genuine new solve NOTIFIES Habit Engine (a write), never reads
    // a snapshot instead — this is the one call site allowed to
    // advance the streak (06_System_Architecture.md §8).
    expect(recordSolveActivity).toHaveBeenCalledWith("user-1");
    expect(getCurrentStreakSnapshot).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      problemId: "problem-1",
      status: "solved",
      xpGranted: 20,
      totalXp: 20,
      streak: { current: 1, longest: 1 }
    });
    expect(result.level).toBeGreaterThanOrEqual(1);
  });

  it("is idempotent: repeating a solve on an already-solved problem grants zero additional XP, writes nothing, and does not re-advance the streak", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1", difficulty: "hard" });
    findProgressByUserAndProblem.mockResolvedValue({ id: "progress-1", status: "solved" });
    sumActiveXpForUser.mockResolvedValue(30);
    getCurrentStreakSnapshot.mockResolvedValue({ current: 3, longest: 5 });

    const result = await solveProblem("user-1", "problem-1");

    expect(upsertSolvedProgress).not.toHaveBeenCalled();
    expect(upsertActiveXpEntry).not.toHaveBeenCalled();
    // An idempotent repeat call must READ the current streak, never
    // WRITE/advance it a second time (08_API_Design.md §11.1's
    // idempotency guarantee, extended to the streak side effect).
    expect(recordSolveActivity).not.toHaveBeenCalled();
    expect(getCurrentStreakSnapshot).toHaveBeenCalledWith("user-1");
    expect(result).toMatchObject({
      problemId: "problem-1",
      status: "solved",
      xpGranted: 0,
      totalXp: 30,
      streak: { current: 3, longest: 5 }
    });
  });

  it("re-solving after an unmark grants XP again (a fresh solve, not blocked by prior history) and notifies Habit Engine as a genuine new solve", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1", difficulty: "easy" });
    findProgressByUserAndProblem.mockResolvedValue({ id: "progress-1", status: "unsolved" });
    upsertSolvedProgress.mockResolvedValue({ id: "progress-1" });
    upsertActiveXpEntry.mockResolvedValue({ id: "entry-1", amount: 10 });
    sumActiveXpForUser.mockResolvedValue(10);
    recordSolveActivity.mockResolvedValue({ current: 1, longest: 4 });

    const result = await solveProblem("user-1", "problem-1");

    expect(upsertActiveXpEntry).toHaveBeenCalledWith("progress-1", "user-1", 10, {});
    expect(recordSolveActivity).toHaveBeenCalledWith("user-1");
    expect(result.xpGranted).toBe(10);
    expect(result.streak).toEqual({ current: 1, longest: 4 });
  });
});
