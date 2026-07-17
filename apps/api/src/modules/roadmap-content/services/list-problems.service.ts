import { resolveActiveEnrollment } from "./resolve-active-enrollment.service";
import { findTopicById } from "../repository/topic.repository";
import { listProblemsByTopicId } from "../repository/problem.repository";
import { paginate } from "../../../shared/pagination";
import { NotFoundError } from "../../../shared/errors/domain-error";
import type { Problem } from "@prisma/client";

/**
 * GET /roadmaps/current/topics/{topicId}/problems (08_API_Design.md
 * §7.2) — "List Problems within a Topic, each annotated with the
 * requesting user's ProblemProgress status and difficulty tier."
 *
 * PHASE 2 SCOPE: omits the ProblemProgress status annotation — see
 * the header note in packages/schemas/src/roadmap/roadmap.schema.ts.
 *
 * Validates the topic belongs to the user's *current* roadmap before
 * listing, per the business invariant in 05_Database.md §10 ("a user
 * cannot have ProblemProgress for a problem outside a roadmap they
 * are enrolled in") applied to browsing: a topicId from a different
 * roadmap is treated as not found, not silently served, consistent
 * with FR18's roadmap-agnosticism (no endpoint assumes a single global
 * topic namespace).
 */
export async function listProblemsForCurrentRoadmapTopic(
  userId: string,
  topicId: string,
  pagination: { cursor?: string; limit: number }
): Promise<{ items: Problem[]; nextCursor: string | null; hasMore: boolean }> {
  const enrollment = await resolveActiveEnrollment(userId);

  const topic = await findTopicById(topicId);
  if (!topic || topic.roadmapId !== enrollment.roadmapId) {
    throw new NotFoundError(
      "No topic with this id exists in your current roadmap."
    );
  }

  const rows = await listProblemsByTopicId(topicId, pagination);
  return paginate(rows, pagination.limit);
}
