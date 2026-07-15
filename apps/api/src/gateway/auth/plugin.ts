import type { FastifyInstance, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { verifyToken, InvalidTokenError, type VerifiedIdentity } from "./verify-token";

declare module "fastify" {
  interface FastifyRequest {
    /**
     * The verified caller's provider identity, attached before any
     * module route handler runs. Undefined on unauthenticated
     * requests to public endpoints (08_API_Design.md §5.1's exception
     * list — e.g. /profiles/{publicProfileId}).
     *
     * NOTE: this is the EXTERNAL (Clerk) identity, not yet resolved
     * to an internal User.id. Phase 1's Identity module adds that
     * resolution (authProviderRef -> User) once it's built — Phase 0
     * only proves token verification works end-to-end.
     */
    verifiedIdentity?: VerifiedIdentity;
  }
}

/**
 * Registers the auth verification step in the request pipeline, per
 * 06_System_Architecture.md §7.2: the Gateway Layer verifies token
 * validity & freshness before any module logic runs. Does not itself
 * reject unauthenticated requests — route-level authorization (via
 * request-context.ts's getAuthenticatedUser) decides what's required
 * per endpoint, since some endpoints are intentionally public
 * (08_API_Design.md §5.1).
 *
 * VERIFIED FIX (stabilization pass, post-Phase-1): wrapped with
 * fastify-plugin. Without this, Fastify's default plugin encapsulation
 * means the onRequest hook below only applies within registerAuth's own
 * child context — NOT to sibling routes registered via app.register()/
 * app.get() elsewhere in server.ts (e.g. /health/authenticated, and
 * every Identity module route). Empirically confirmed: with the hook
 * unwrapped, request.verifiedIdentity was `undefined` for a VALID
 * Bearer token on every route outside this plugin's own context,
 * meaning requireAuthenticatedIdentity() always threw a plain 401
 * regardless of token validity — this, not Clerk configuration, was
 * the actual cause of "/health/authenticated reaches Clerk token
 * verification... still requires final validation." No hook logic,
 * request parsing, or error handling below changed — only how this
 * function is exported.
 */
export const registerAuth = fp(async function registerAuth(
  app: FastifyInstance
) {
  app.addHook("onRequest", async (request: FastifyRequest) => {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) return;

    const token = header.slice("Bearer ".length);
    try {
      request.verifiedIdentity = await verifyToken(token);
    } catch (err) {
      if (err instanceof InvalidTokenError) throw err;
      throw err;
    }
  });
});
