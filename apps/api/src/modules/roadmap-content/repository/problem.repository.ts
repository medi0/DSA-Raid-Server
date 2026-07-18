import type { Problem, Topic } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads to the `problems` table (05_Database.md §4.5). Writes
 * belong to content administration (out of scope for MVP), so this
 * file is read-only by design.
 *
 * Only `active` problems are ever returned — a Problem is deactivated
 * rather than deleted once any ProblemProgress references it
 * (05_Database.md §4.5), so browsing must exclude inactive rows the
 * same way an inactive Roadmap is excluded from enrollment (see
 * roadmap-enrollment.repository.ts's resolveDefaultRoadmapId).
 */

/**
 * Looks up a single Problem by id, joined with its Topic (needed to
 * resolve the Problem's `roadmapId` for enrollment validation — see
 * services/resolve-enrolled-problem.service.ts, added in Phase 3 for
 * Progression's core-loop use). Only `active` problems are returned,
 * same rule as listProblemsByTopicId above: a deactivated problem is
 * not solvable going forward, even though historical ProblemProgress
 * rows referencing it are never deleted (05_Database.md §4.5).
 */
export function findActiveProblemById(
  id: string
): Promise<(Problem & { topic: Topic }) | null> {
  return prisma.problem.findFirst({
    where: { id, active: true },
    include: { topic: true }
  });
}

/**
 * Lists Problems for a topic in fixed, content-defined order
 * (08_API_Design.md §10.3), ordered by `position` with `id` as a
 * tiebreak, matching topic.repository.ts's ordering convention.
 * Fetches `limit + 1` rows for the same reason as
 * listTopicsByRoadmapId — see apps/api/src/shared/pagination.ts.
 */
export function listProblemsByTopicId(
  topicId: string,
  { cursor, limit }: { cursor?: string; limit: number }
): Promise<Problem[]> {
  return prisma.problem.findMany({
    where: { topicId, active: true },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
  });
}

/**
 * Counts active Problems per topic, batched across every topic on a
 * page in one query (avoids an N+1 per-topic count). Backs
 * `topicSchema.problemCount` (packages/schemas/src/roadmap/roadmap.schema.ts) —
 * NOT a solved count; see that file's header for why solved/unsolved
 * annotation is out of Phase 2 scope.
 */
export async function countActiveProblemsByTopicIds(
  topicIds: string[]
): Promise<Map<string, number>> {
  if (topicIds.length === 0) return new Map();

  const grouped = await prisma.problem.groupBy({
    by: ["topicId"],
    where: { topicId: { in: topicIds }, active: true },
    _count: { _all: true }
  });

  const counts = new Map<string, number>();
  for (const row of grouped) {
    counts.set(row.topicId, row._count._all);
  }
  return counts;
}
