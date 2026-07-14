import type { FastifyInstance } from "fastify";
import { updateMeRequestSchema } from "@dsa-raid/schemas";
import { resolveAuthenticatedUser } from "../services/resolve-authenticated-user.service";
import { updateDisplayNameForUser } from "../services/update-identity.service";
import { toUserResponse } from "../types/identity.types";

/**
 * PATCH /users/me (08_API_Design.md §7.1) — "Update mutable identity
 * fields (e.g., display name)."
 */
export async function registerUpdateMeRoute(app: FastifyInstance) {
  app.patch("/users/me", async (request) => {
    const user = await resolveAuthenticatedUser(request);
    const body = updateMeRequestSchema.parse(request.body);
    const updated = await updateDisplayNameForUser(user.id, body.displayName);
    return toUserResponse(updated);
  });
}
