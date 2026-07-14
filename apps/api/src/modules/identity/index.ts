/**
 * Public interface for the "identity" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * - `identityRoutes` is registered once in server.ts.
 * - `getUserById` is the sanctioned read-only accessor other modules
 *   will use starting Phase 2+ (no other module queries the `users`
 *   table directly).
 */
export { identityRoutes } from "./routes";
export { getUserById } from "./services/get-user.service";
