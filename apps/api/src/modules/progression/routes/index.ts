import type { FastifyInstance } from "fastify";
import { registerMarkSolvedRoute } from "./mark-solved.route";
import { registerUnmarkSolvedRoute } from "./unmark-solved.route";
import { registerGetLevelRoute } from "./get-level.route";

/**
 * Registers every Progression module route, mirroring
 * roadmap-content/routes/index.ts's pattern.
 */
export async function progressionRoutes(app: FastifyInstance) {
  await registerMarkSolvedRoute(app);
  await registerUnmarkSolvedRoute(app);
  await registerGetLevelRoute(app);
}
