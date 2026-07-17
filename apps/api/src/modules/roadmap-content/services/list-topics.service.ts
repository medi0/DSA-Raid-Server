import { resolveActiveEnrollment } from "./resolve-active-enrollment.service";
import {
  listTopicsByRoadmapId
} from "../repository/topic.repository";
import { countActiveProblemsByTopicIds } from "../repository/problem.repository";
import { paginate } from "../../../shared/pagination";
import type { TopicWithProblemCount } from "../types/roadmap-content.types";

/**
 * GET /roadmaps/current/topics (08_API_Design.md §7.2) — "List Topics
 * within the current roadmap, in order, each with aggregate
 * solved/unsolved counts for the requesting user."
 *
 * PHASE 2 SCOPE: returns each topic's total active-problem count, not
 * a solved/unsolved aggregate — see the header note in
 * packages/schemas/src/roadmap/roadmap.schema.ts for why (Progression
 * module, which owns that data, doesn't exist until Phase 3).
 */
export async function listCurrentRoadmapTopics(
  userId: string,
  pagination: { cursor?: string; limit: number }
): Promise<{ items: TopicWithProblemCount[]; nextCursor: string | null; hasMore: boolean }> {
  const enrollment = await resolveActiveEnrollment(userId);

  const rows = await listTopicsByRoadmapId(enrollment.roadmapId, pagination);
  const { items, nextCursor, hasMore } = paginate(rows, pagination.limit);

  const counts = await countActiveProblemsByTopicIds(items.map((t) => t.id));

  return {
    items: items.map((topic) => ({
      ...topic,
      problemCount: counts.get(topic.id) ?? 0
    })),
    nextCursor,
    hasMore
  };
}
