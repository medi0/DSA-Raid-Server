import type { FastifyInstance } from "fastify";
import { deleteMeRequestSchema } from "@dsa-raid/schemas";
import { resolveAuthenticatedUser } from "../services/resolve-authenticated-user.service";
import { deleteUserAccount } from "../services/delete-account.service";

/**
 * DELETE /users/me (08_API_Design.md §7.1). Requires the request body
 * to include `{ "confirm": "DELETE" }` — see
 * packages/schemas/src/identity/user.schema.ts's deleteMeRequestSchema
 * for the rationale (F5, 07_UX_Principles.md §10). A malformed/missing
 * confirmation fails Zod validation with a 400, never proceeds to the
 * cascading delete "just in case."
 *
 * Per 08_API_Design.md §11.4, this is explicitly NOT auto-retried by
 * clients on ambiguous failure — it is not idempotent in the way other
 * MVP writes are (a second call after deletion has nothing to act on).
 */
export async function registerDeleteMeRoute(app: FastifyInstance) {
  app.delete("/users/me", async (request, reply) => {
    const user = await resolveAuthenticatedUser(request);
    deleteMeRequestSchema.parse(request.body);
    await deleteUserAccount(user.id);
    reply.status(204).send();
  });
}
