import type { FastifyInstance } from "fastify";
import { registerGetCurrentRoadmapRoute } from "./get-current-roadmap.route";
import { registerListTopicsRoute } from "./list-topics.route";
import { registerListProblemsRoute } from "./list-problems.route";

/**
 * Registers every Roadmap Content module route, mirroring
 * identity/routes/index.ts's pattern. Routes carry their own full
 * paths (matching 08_API_Design.md §7.2's endpoint table) rather than
 * relying on a shared { prefix }, since /roadmaps/current itself
 * (no trailing segment) is one of the three paths.
 */
export async function roadmapContentRoutes(app: FastifyInstance) {
  await registerGetCurrentRoadmapRoute(app);
  await registerListTopicsRoute(app);
  await registerListProblemsRoute(app);
}
