import type { FastifyInstance } from "fastify";
import { resolveAuthenticatedUser } from "../../identity";
import { getUserLevel } from "../services/get-level.service";

/**
 * GET /users/me/level (08_API_Design.md §7.3, FR6). A user with zero
 * solves has 0 totalXp and level 1 (levelForTotalXp(0) === 1) — no
 * special "no data yet" branch needed, since a brand-new account's
 * real state (0 XP) is already the correct answer, consistent with
 * P4/P6 (07_UX_Principles.md) — never a distinct "empty" value from
 * the real zero state.
 */
export async function registerGetLevelRoute(app: FastifyInstance) {
  app.get("/users/me/level", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    return getUserLevel(user.id);
  });
}
