import type { FastifyInstance } from "fastify";
import { registerGetStreakRoute } from "./get-streak.route";
import { registerGetDailyTargetRoute } from "./get-daily-target.route";

/**
 * Registers every Habit Engine module route, mirroring
 * roadmap-content/routes/index.ts and progression/routes/index.ts's
 * pattern. No mark-solved-equivalent write endpoint exists here —
 * Habit Engine's writes happen only as a side effect of Progression's
 * solve event (recordSolveActivity, called from
 * solve-problem.service.ts), never via a directly client-callable
 * route, per 06_System_Architecture.md §4.2's write-isolation rule.
 */
export async function habitEngineRoutes(app: FastifyInstance) {
  await registerGetStreakRoute(app);
  await registerGetDailyTargetRoute(app);
}
