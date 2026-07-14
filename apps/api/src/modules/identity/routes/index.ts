import type { FastifyInstance } from "fastify";
import { registerCreateSessionRoute } from "./create-session.route";
import { registerDeleteSessionRoute } from "./delete-session.route";
import { registerGetMeRoute } from "./get-me.route";
import { registerUpdateMeRoute } from "./update-me.route";
import { registerDeleteMeRoute } from "./delete-me.route";

/**
 * Registers every Identity module route on the given Fastify
 * instance. Routes carry their own full paths (/auth/session,
 * /users/me) rather than relying on a prefix, matching
 * 08_API_Design.md §7.1's endpoint table exactly — see the note in
 * server.ts about why no { prefix } option is used here.
 */
export async function identityRoutes(app: FastifyInstance) {
  await registerCreateSessionRoute(app);
  await registerDeleteSessionRoute(app);
  await registerGetMeRoute(app);
  await registerUpdateMeRoute(app);
  await registerDeleteMeRoute(app);
}
