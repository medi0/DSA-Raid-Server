import type { FastifyInstance } from "fastify";
import { resolveAuthenticatedUser } from "../../identity";
import { getCurrentRoadmapForUser } from "../services/get-current-roadmap.service";
import { toCurrentRoadmapResponse } from "../types/roadmap-content.types";
import { ROADMAP_CONTENT_CACHE_CONTROL } from "./cache";

/**
 * GET /roadmaps/current (08_API_Design.md §7.2).
 */
export async function registerGetCurrentRoadmapRoute(app: FastifyInstance) {
  app.get("/roadmaps/current", async (request, reply) => {
    const user = await resolveAuthenticatedUser(request);
    const { roadmap, enrollment } = await getCurrentRoadmapForUser(user.id);

    reply.header("Cache-Control", ROADMAP_CONTENT_CACHE_CONTROL);
    return toCurrentRoadmapResponse(roadmap, enrollment);
  });
}
