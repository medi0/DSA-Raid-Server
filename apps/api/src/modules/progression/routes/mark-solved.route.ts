import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { markSolvedRequestSchema } from "@dsa-raid/schemas";
import { resolveAuthenticatedUser } from "../../identity";
import { solveProblem } from "../services/solve-problem.service";

const paramsSchema = z.object({ problemId: z.string() });

/**
 * POST /problems/{problemId}/progress (08_API_Design.md §7.3) — the
 * core loop's primary endpoint (FR4, FR5, FR7). Request body is
 * intentionally empty (markSolvedRequestSchema) — no XP or streak
 * value is ever client-supplied (06_System_Architecture.md §6.1).
 */
export async function registerMarkSolvedRoute(app: FastifyInstance) {
  app.post("/problems/:problemId/progress", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    const { problemId } = paramsSchema.parse(request.params);
    markSolvedRequestSchema.parse(request.body ?? {});

    return solveProblem(user.id, problemId);
  });
}
