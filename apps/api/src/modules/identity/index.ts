/**
 * Public interface for the "identity" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * - `identityRoutes` is registered once in server.ts.
 * - `getUserById` is the sanctioned read-only accessor other modules
 *   use to resolve a User by internal id (no other module queries
 *   the `users` table directly).
 * - `resolveAuthenticatedUser` is the sanctioned way any module
 *   resolves "which internal User is making this request" from a
 *   Fastify request's verified identity (06_System_Architecture.md
 *   §7.1 — never trusted from a client-supplied id). Identity's own
 *   routes (get-me, update-me, delete-me) already used this
 *   internally since Phase 1; exposed here starting Phase 2 because
 *   Roadmap Content's authenticated read routes are the first
 *   non-Identity routes that need it, and every subsequent module
 *   with authenticated endpoints (Progression, Habit Engine,
 *   Achievements, Profile, Social) will need the same resolution —
 *   this is the one sanctioned place for it, not re-derived per
 *   module.
 */
export { identityRoutes } from "./routes";
export { getUserById } from "./services/get-user.service";
export { resolveAuthenticatedUser } from "./services/resolve-authenticated-user.service";
