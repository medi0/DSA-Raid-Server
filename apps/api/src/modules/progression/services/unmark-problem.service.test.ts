import { describe, it, expect, vi, beforeEach } from "vitest";

const resolveEnrolledProblem = vi.fn();
const findProgressByUserAndProblem = vi.fn();
const markProgressUnsolved = vi.fn();
const reverseActiveXpEntry = vi.fn();
const sumActiveXpForUser = vi.fn();

vi.mock("../../roadmap-content", () => ({
  resolveEnrolledProblem: (...args: unknown[]) => resolveEnrolledProblem(...args)
}));

vi.mock("../repository/problem-progress.repository", () => ({
  findProgressByUserAndProblem: (...args: unknown[]) =>
    findProgressByUserAndProblem(...args),
  markProgressUnsolved: (...args: unknown[]) => markProgressUnsolved(...args)
}));

vi.mock("../repository/xp-ledger.repository", () => ({
  reverseActiveXpEntry: (...args: unknown[]) => reverseActiveXpEntry(...args),
  sumActiveXpForUser: (...args: unknown[]) => sumActiveXpForUser(...args)
}));

vi.mock("../../../db/prisma-client", () => ({
  prisma: {
    $transaction: (fn: (tx: unknown) => unknown) => fn({})
  }
}));

import { unmarkProblem } from "./unmark-problem.service";

describe("unmarkProblem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is idempotent: unmarking a problem with no progress row is a no-op returning the current (unsolved) state", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1" });
    findProgressByUserAndProblem.mockResolvedValue(null);
    sumActiveXpForUser.mockResolvedValue(0);

    const result = await unmarkProblem("user-1", "problem-1");

    expect(reverseActiveXpEntry).not.toHaveBeenCalled();
    expect(markProgressUnsolved).not.toHaveBeenCalled();
    expect(result).toMatchObject({ problemId: "problem-1", status: "unsolved", xpGranted: 0, totalXp: 0 });
  });

  it("is idempotent: unmarking an already-unsolved problem is a no-op", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1" });
    findProgressByUserAndProblem.mockResolvedValue({ id: "progress-1", status: "unsolved" });
    sumActiveXpForUser.mockResolvedValue(20);

    const result = await unmarkProblem("user-1", "problem-1");

    expect(reverseActiveXpEntry).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "unsolved", xpGranted: 0, totalXp: 20 });
  });

  it("reverses the XP entry and flips status to unsolved for a solved problem", async () => {
    resolveEnrolledProblem.mockResolvedValue({ id: "problem-1" });
    findProgressByUserAndProblem.mockResolvedValue({ id: "progress-1", status: "solved" });
    reverseActiveXpEntry.mockResolvedValue({ id: "entry-1", state: "reversed" });
    markProgressUnsolved.mockResolvedValue({ id: "progress-1", status: "unsolved" });
    sumActiveXpForUser.mockResolvedValue(0);

    const result = await unmarkProblem("user-1", "problem-1");

    expect(reverseActiveXpEntry).toHaveBeenCalledWith("progress-1", {});
    expect(markProgressUnsolved).toHaveBeenCalledWith("user-1", "problem-1", {});
    expect(result).toMatchObject({ problemId: "problem-1", status: "unsolved", xpGranted: 0, totalXp: 0 });
  });

  it("propagates enrollment-validation failures (404/422) unchanged", async () => {
    resolveEnrolledProblem.mockRejectedValue(
      Object.assign(new Error("nope"), { statusCode: 404, code: "NOT_FOUND" })
    );

    await expect(unmarkProblem("user-1", "problem-1")).rejects.toMatchObject({ statusCode: 404 });
    expect(findProgressByUserAndProblem).not.toHaveBeenCalled();
  });
});
