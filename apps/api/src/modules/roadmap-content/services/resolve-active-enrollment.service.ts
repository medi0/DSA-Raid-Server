import type { RoadmapEnrollment } from "@prisma/client";
import { findActiveEnrollmentForUser } from "../repository/roadmap-enrollment.repository";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * Internal helper shared by every Phase 2 service that needs "the
 * current roadmap" (get-current-roadmap, list-topics, list-problems).
 * Not exported via the module's public index.ts — this is
 * intra-module composition, not a cross-module read interface.
 *
 * Every signed-up user has exactly one active enrollment by the
 * Phase 1 signup-transaction guarantee (06_System_Architecture.md
 * §7.3: "never authenticated-but-unenrolled"). Throwing NotFoundError
 * if that's somehow violated is the same honest-failure pattern
 * identity's resolveAuthenticatedUser uses for a missing User row —
 * a real bug should surface as a clear 404, not a silent null spread.
 */
export async function resolveActiveEnrollment(
  userId: string
): Promise<RoadmapEnrollment> {
  const enrollment = await findActiveEnrollmentForUser(userId);
  if (!enrollment) {
    throw new NotFoundError(
      "No active roadmap enrollment exists for this user."
    );
  }
  return enrollment;
}
