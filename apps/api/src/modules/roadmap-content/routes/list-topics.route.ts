import type { FastifyInstance } from "fastify";
import { paginationQuerySchema } from "@dsa-raid/schemas";
import { resolveAuthenticatedUser } from "../../identity";
import { listCurrentRoadmapTopics } from "../services/list-topics.service";
import { toTopicResponse } from "../types/roadmap-content.types";
import { ROADMAP_CONTENT_CACHE_CONTROL } from "./cache";

/**
 * GET /roadmaps/current/topics (08_API_Design.md §7.2).
 */
export async function registerListTopicsRoute(app: FastifyInstance) {
  app.get("/roadmaps/current/topics", async (request, reply) => {
    const user = await resolveAuthenticatedUser(request);
    const { cursor, limit } = paginationQuerySchema.parse(request.query);

    const { items, nextCursor, hasMore } = await listCurrentRoadmapTopics(
      user.id,
      { cursor, limit }
    );

    reply.header("Cache-Control", ROADMAP_CONTENT_CACHE_CONTROL);
    return {
      items: items.map(toTopicResponse),
      nextCursor,
      hasMore
    };
  });
}
