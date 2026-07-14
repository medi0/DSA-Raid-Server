import type { FastifyInstance } from "fastify";
import { resolveAuthenticatedUser } from "../services/resolve-authenticated-user.service";
import { toUserResponse } from "../types/identity.types";

/**
 * GET /users/me (08_API_Design.md §7.1) — "Retrieve the authenticated
 * user's own core identity record."
 */
export async function registerGetMeRoute(app: FastifyInstance) {
  app.get("/users/me", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    return toUserResponse(user);
  });
}
