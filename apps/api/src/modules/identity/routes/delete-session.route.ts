import type { FastifyInstance } from "fastify";
import { requireAuthenticatedIdentity } from "../../../gateway/request-context";

/**
 * DELETE /auth/session (08_API_Design.md §7.1) — "End the current
 * session (logout)."
 *
 * IMPORTANT — honest implementation note: per
 * 06_System_Architecture.md §10 principle 1, the backend is
 * stateless and holds no per-request session state; session
 * issuance/revocation is entirely Clerk's responsibility, handled
 * client-side (ADR-016). This endpoint therefore performs no backend
 * state change — it exists to satisfy the contract's symmetry and as
 * an extension point for a future server-side concern (e.g., an
 * audit-log entry), not because there is server session state to
 * clear today. It still requires a valid token (so an unauthenticated
 * caller gets a real 401, not a false "logged out" success).
 */
export async function registerDeleteSessionRoute(app: FastifyInstance) {
  app.delete("/auth/session", async (request, reply) => {
    requireAuthenticatedIdentity(request);
    reply.status(204).send();
  });
}
