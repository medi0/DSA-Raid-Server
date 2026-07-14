import type { FastifyInstance } from "fastify";
import { createSessionRequestSchema } from "@dsa-raid/schemas";
import { requireAuthenticatedIdentity } from "../../../gateway/request-context";
import { findOrProvisionUser } from "../services/provision-user.service";
import { toUserResponse } from "../types/identity.types";

/**
 * POST /auth/session (08_API_Design.md §7.1).
 *
 * Exchanges a verified identity-provider credential (already checked
 * by gateway/auth's onRequest hook, per 06_System_Architecture.md
 * §7.2) for the application's own User record — creating it on first
 * call, per the design note in 08_API_Design.md §7.1: "the same
 * transaction that creates the User also creates the default
 * RoadmapEnrollment... this keeps FR1/FR2's 'no manual setup'
 * guarantee a property of the contract, not something the client has
 * to orchestrate across two calls."
 *
 * This endpoint requires an already-verified bearer token (it does
 * NOT itself perform the identity-provider handshake — that's Clerk's
 * job, client-side, before this call). If no verified identity is
 * attached to the request, requireAuthenticatedIdentity throws 401.
 */
export async function registerCreateSessionRoute(app: FastifyInstance) {
  app.post("/auth/session", async (request, reply) => {
    const { externalId } = requireAuthenticatedIdentity(request);
    const body = createSessionRequestSchema.parse(request.body ?? {});

    const { user, created } = await findOrProvisionUser(
      externalId,
      body.displayName ?? "DSA Raid User"
    );

    reply.status(created ? 201 : 200);
    return { user: toUserResponse(user), created };
  });
}
