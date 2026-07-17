import type { Roadmap, RoadmapEnrollment } from "@prisma/client";
import { resolveActiveEnrollment } from "./resolve-active-enrollment.service";
import { findRoadmapById } from "../repository/roadmap.repository";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * GET /roadmaps/current (08_API_Design.md §7.2) — "Retrieve the
 * authenticated user's active RoadmapEnrollment and its associated
 * Roadmap metadata. In MVP, always resolves to the single
 * auto-assigned enrollment (05_Database.md §9)."
 */
export async function getCurrentRoadmapForUser(
  userId: string
): Promise<{ roadmap: Roadmap; enrollment: RoadmapEnrollment }> {
  const enrollment = await resolveActiveEnrollment(userId);
  const roadmap = await findRoadmapById(enrollment.roadmapId);
  if (!roadmap) {
    // Should be unreachable (FK-enforced), but per §14 principle 3
    // (06_System_Architecture.md) this is an honest failure, not a
    // silently-tolerated null.
    throw new NotFoundError("The enrolled roadmap no longer exists.");
  }
  return { roadmap, enrollment };
}
