import type { FastifyInstance } from "fastify";
import { resolveAuthenticatedUser } from "../../identity";
import { getDailyTarget } from "../services/get-daily-target.service";

/** GET /users/me/daily-target (08_API_Design.md §7.4, FR11). */
export async function registerGetDailyTargetRoute(app: FastifyInstance) {
  app.get("/users/me/daily-target", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    return getDailyTarget(user.id);
  });
}
