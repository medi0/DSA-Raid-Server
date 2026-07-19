import type { FastifyInstance } from "fastify";
import { resolveAuthenticatedUser } from "../../identity";
import { getUserStreak } from "../services/get-streak.service";

/**
 * GET /users/me/streak (08_API_Design.md §7.4, FR9/FR10/FR12). No
 * distinct "lapse"/"return" endpoint exists in this contract — a
 * returning user calls this exact same route as a first-ever session
 * would, per 07_UX_Principles.md §4.3's explicit re-entry pattern.
 */
export async function registerGetStreakRoute(app: FastifyInstance) {
  app.get("/users/me/streak", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    return getUserStreak(user.id);
  });
}
