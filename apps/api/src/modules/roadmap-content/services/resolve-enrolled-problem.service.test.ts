import { describe, it, expect, vi, beforeEach } from "vitest";

const resolveActiveEnrollment = vi.fn();
const findActiveProblemById = vi.fn();

vi.mock("./resolve-active-enrollment.service", () => ({
  resolveActiveEnrollment: (...args: unknown[]) => resolveActiveEnrollment(...args)
}));
vi.mock("../repository/problem.repository", () => ({
  findActiveProblemById: (...args: unknown[]) => findActiveProblemById(...args)
}));

import { resolveEnrolledProblem } from "./resolve-enrolled-problem.service";

describe("resolveEnrolledProblem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the Problem when it belongs to the user's active roadmap", async () => {
    resolveActiveEnrollment.mockResolvedValue({ roadmapId: "roadmap-1" });
    findActiveProblemById.mockResolvedValue({
      id: "problem-1",
      topic: { roadmapId: "roadmap-1" }
    });

    const result = await resolveEnrolledProblem("user-1", "problem-1");
    expect(result.id).toBe("problem-1");
  });

  it("throws NotFoundError (404) when the problem doesn't exist or is deactivated", async () => {
    resolveActiveEnrollment.mockResolvedValue({ roadmapId: "roadmap-1" });
    findActiveProblemById.mockResolvedValue(null);

    await expect(resolveEnrolledProblem("user-1", "missing")).rejects.toMatchObject({
      statusCode: 404
    });
  });

  it("throws ValidationError (422) when the problem belongs to a roadmap the user isn't enrolled in", async () => {
    resolveActiveEnrollment.mockResolvedValue({ roadmapId: "roadmap-1" });
    findActiveProblemById.mockResolvedValue({
      id: "problem-1",
      topic: { roadmapId: "roadmap-2" }
    });

    await expect(resolveEnrolledProblem("user-1", "problem-1")).rejects.toMatchObject({
      statusCode: 422
    });
  });
});
