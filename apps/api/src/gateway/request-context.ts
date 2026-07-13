import type { FastifyRequest } from "fastify";

/**
 * Reads the verified identity attached by gateway/auth/plugin.ts. Per
 * 06_System_Architecture.md §7.1: no module ever trusts a
 * client-supplied user identifier — this is the only accepted
 * source of "which user is making this request."
 *
 * Returns the PROVIDER-agnostic external id (e.g. Clerk's `sub`,
 * ADR-016). Resolving this to an internal `User.id` is the Identity
 * module's job (Phase 1) — this function deliberately stays
 * provider-agnostic and does not itself do that lookup, so it never
 * needs to change when the Identity module is built out.
 */
export interface AuthenticatedIdentity {
  externalId: string;
}

export function requireAuthenticatedIdentity(request: FastifyRequest): AuthenticatedIdentity {
  if (!request.verifiedIdentity) {
    throw Object.assign(new Error("Not authenticated"), { statusCode: 401, code: "UNAUTHENTICATED" });
  }
  return { externalId: request.verifiedIdentity.externalId };
}

