import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { paginationQuerySchema } from "@dsa-raid/schemas";
import { resolveAuthenticatedUser } from "../../identity";
import { listProblemsForCurrentRoadmapTopic } from "../services/list-problems.service";
import { toProblemResponse } from "../types/roadmap-content.types";
import { ROADMAP_CONTENT_CACHE_CONTROL } from "./cache";

const paramsSchema = z.object({ topicId: z.string() });

/**
 * GET /roadmaps/current/topics/{topicId}/problems (08_API_Design.md §7.2).
 */
export async function registerListProblemsRoute(app: FastifyInstance) {
  app.get("/roadmaps/current/topics/:topicId/problems", async (request, reply) => {
    const user = await resolveAuthenticatedUser(request);
    const { topicId } = paramsSchema.parse(request.params);
    const { cursor, limit } = paginationQuerySchema.parse(request.query);

    const { items, nextCursor, hasMore } = await listProblemsForCurrentRoadmapTopic(
      user.id,
      topicId,
      { cursor, limit }
    );

    reply.header("Cache-Control", ROADMAP_CONTENT_CACHE_CONTROL);
    return {
      items: items.map(toProblemResponse),
      nextCursor,
      hasMore
    };
  });
}
