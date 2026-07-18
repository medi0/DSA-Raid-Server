import type { Problem } from "@prisma/client";
import { resolveActiveEnrollment } from "./resolve-active-enrollment.service";
import { findActiveProblemById } from "../repository/problem.repository";
import { NotFoundError, ValidationError } from "../../../shared/errors/domain-error";

/**
 * Validates that `problemId` belongs to the requesting user's
 * *current* roadmap enrollment, and returns the Problem row if so.
 * This is the read interface roadmap-content's own index.ts (Phase 2)
 * already anticipated: "Progression will, starting Phase 3, [use this]
 * to validate a problem belongs to a user's enrollment before
 * recording a solve." Exported via index.ts starting this phase —
 * Progression's solve/unmark services call this rather than querying
 * `problems`/`roadmap_enrollments` directly, per the module
 * write/read-isolation rule (06_System_Architecture.md §4.2).
 *
 * Two distinct honest-failure modes, per 08_API_Design.md §9.2's
 * status-code table:
 *   - The problem doesn't exist (or is deactivated) at all → 404
 *     NotFoundError. Mirrors list-problems.service.ts's treatment of
 *     a missing/deactivated row.
 *   - The problem exists, but its topic's roadmap isn't the user's
 *     *current* enrollment → 422 ValidationError. This is
 *     08_API_Design.md §9.2's own worked example for 422: "marking a
 *     problem solved for a roadmap the user isn't enrolled in, per
 *     05_Database.md §10." This is deliberately a different status
 *     code than list-problems.service.ts's analogous "topic outside
 *     your roadmap" case (404) — that's a read/browse path where
 *     "not found" is the honest framing for discovery; this is a
 *     write-path business-rule violation, which the API contract
 *     explicitly designates 422 for.
 */
export async function resolveEnrolledProblem(
  userId: string,
  problemId: string
): Promise<Problem> {
  const enrollment = await resolveActiveEnrollment(userId);

  const problem = await findActiveProblemById(problemId);
  if (!problem) {
    throw new NotFoundError("No problem with this id exists.");
  }
  if (problem.topic.roadmapId !== enrollment.roadmapId) {
    throw new ValidationError(
      "This problem is not part of your current roadmap enrollment."
    );
  }

  return problem;
}
