import type { Topic } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns reads to the `topics` table (05_Database.md §4.4). Writes
 * belong to content administration (out of scope for MVP), so this
 * file is read-only by design.
 */

export function findTopicById(id: string): Promise<Topic | null> {
  return prisma.topic.findUnique({ where: { id } });
}

/**
 * Lists Topics for a roadmap in fixed, content-defined order
 * (08_API_Design.md §10.3 — "not user-sortable in MVP"), ordered by
 * `position` with `id` as a tiebreak so the ordering is a total order
 * suitable for cursor pagination (08_API_Design.md §10.1).
 *
 * Fetches `limit + 1` rows so the caller (list-topics.service.ts) can
 * determine `hasMore` from this single query, per
 * apps/api/src/shared/pagination.ts's contract.
 */
export function listTopicsByRoadmapId(
  roadmapId: string,
  { cursor, limit }: { cursor?: string; limit: number }
): Promise<Topic[]> {
  return prisma.topic.findMany({
    where: { roadmapId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
  });
}
