import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { resolveAuthenticatedUser } from "../../identity";
import { unmarkProblem } from "../services/unmark-problem.service";

const paramsSchema = z.object({ problemId: z.string() });

/**
 * DELETE /problems/{problemId}/progress (08_API_Design.md §7.3) — the
 * reversal flow (FR4, fully reversible). Returns 200 with the
 * composed post-reversal state, not 204 — unlike a bare settings
 * toggle, the client needs the updated totalXp/level in the same
 * response to reflect the reduction immediately (NFR1), so this is
 * not a "no meaningful response body" case per 08_API_Design.md §9.2.
 */
export async function registerUnmarkSolvedRoute(app: FastifyInstance) {
  app.delete("/problems/:problemId/progress", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    const { problemId } = paramsSchema.parse(request.params);

    return unmarkProblem(user.id, problemId);
  });
}
