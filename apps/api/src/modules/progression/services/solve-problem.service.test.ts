import { describe, it, expect, vi, beforeEach } from "vitest";

const resolveEnrolledProblem = vi.fn();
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

    const result = await solveProblem("user-1", "problem-1");

    expect(upsertSolvedProgress).toHaveBeenCalledWith("user-1", "problem-1", {});
    expect(upsertActiveXpEntry).toHaveBeenCalledWith("progress-1", "user-1", 20, {});
    expect(result).toMatchObject({
      problemId: "problem-1",
      status: "solved",
      xpGranted: 20,
      totalXp: 20
    });
    expect(result.level).toBeGreaterThanOrEqual(1);
  });

  it("is idempotent: repeating a solve on an already-solved problem grants zero additional XP and writes nothing", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1", difficulty: "hard" });
    findProgressByUserAndProblem.mockResolvedValue({ id: "progress-1", status: "solved" });
    sumActiveXpForUser.mockResolvedValue(30);

    const result = await solveProblem("user-1", "problem-1");

    expect(upsertSolvedProgress).not.toHaveBeenCalled();
    expect(upsertActiveXpEntry).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      problemId: "problem-1",
      status: "solved",
      xpGranted: 0,
      totalXp: 30
    });
  });

  it("re-solving after an unmark grants XP again (a fresh solve, not blocked by prior history)", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1", difficulty: "easy" });
    findProgressByUserAndProblem.mockResolvedValue({ id: "progress-1", status: "unsolved" });
    upsertSolvedProgress.mockResolvedValue({ id: "progress-1" });
    upsertActiveXpEntry.mockResolvedValue({ id: "entry-1", amount: 10 });
    sumActiveXpForUser.mockResolvedValue(10);

    const result = await solveProblem("user-1", "problem-1");

    expect(upsertActiveXpEntry).toHaveBeenCalledWith("progress-1", "user-1", 10, {});
    expect(result.xpGranted).toBe(10);
  });
});
