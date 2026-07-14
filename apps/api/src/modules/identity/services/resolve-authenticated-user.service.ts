import type { FastifyRequest } from "fastify";
import type { User } from "@prisma/client";
import { requireAuthenticatedIdentity } from "../../../gateway/request-context";
import { findUserByAuthProviderRef } from "../repository/user.repository";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * Resolves the caller's internal User row from the verified bearer
 * token (never from a client-supplied id — 06_System_Architecture.md
 * §7.1, 08_API_Design.md §5.1). Every "/users/me..." route uses this
 * rather than re-deriving the lookup inline, so the "acting user"
 * resolution logic lives in exactly one place.
 *
 * Throws NotFoundError (not 401) if the token is valid but no User
 * row exists yet — this is a distinct, honest failure mode from
 * "not authenticated": it means the client skipped POST /auth/session
 * (08_API_Design.md §7.1's signup step) before calling an
 * authenticated endpoint.
 */
export async function resolveAuthenticatedUser(
  request: FastifyRequest
): Promise<User> {
  const { externalId } = requireAuthenticatedIdentity(request);
  const user = await findUserByAuthProviderRef(externalId);
  if (!user) {
    throw new NotFoundError(
      "No account exists for this identity yet. Call POST /auth/session first."
    );
  }
  return user;
}
