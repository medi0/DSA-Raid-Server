import { findUserById as repoFindUserById } from "../repository/user.repository";

/**
 * Read-only accessor exposed via the module's public index.ts, for
 * other modules that need to resolve a User by internal id (e.g.
 * Profile composing a display name in Phase 6, Social validating a
 * followee exists in Phase 7). No other module may query the `users`
 * table directly — this is the sanctioned read path, per
 * 06_System_Architecture.md §4.2's "a module may read another
 * module's state... only the owning module ever writes."
 */
export const getUserById = repoFindUserById;
