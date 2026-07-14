import type { User } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";
import {
  createUser,
  findUserByAuthProviderRef
} from "../repository/user.repository";
import { createDefaultSettings } from "../repository/account-settings.repository";
import { enrollUserInDefaultRoadmap } from "../../roadmap-content";

/**
 * Resolves the signup step described in 08_API_Design.md §7.1's design
 * note: "Signup ... is modeled as the identity-provider exchange
 * (/auth/session, first call) triggering user creation server-side if
 * no User exists yet." Called from the POST /auth/session route.
 *
 * Idempotent by natural key (authProviderRef): if a User already
 * exists for this external identity, it's returned as-is — this
 * mirrors the "find or create" shape every subsequent sign-in through
 * the same route will hit, not just the very first one.
 *
 * The create path runs User + AccountSettings + the default
 * RoadmapEnrollment in a SINGLE transaction, per
 * 06_System_Architecture.md §7.3: "a user must never exist in a state
 * where they are authenticated but have no active roadmap enrollment."
 * RoadmapEnrollment itself is written by roadmap-content's own
 * repository (via its exported service), never by this module
 * directly — write-isolation is preserved even inside a shared
 * transaction (06_System_Architecture.md §4.2).
 */
export async function findOrProvisionUser(
  authProviderRef: string,
  displayName: string
): Promise<{ user: User; created: boolean }> {
  const existing = await findUserByAuthProviderRef(authProviderRef);
  if (existing) {
    return { user: existing, created: false };
  }

  const user = await prisma.$transaction(async (tx) => {
    const created = await createUser({ displayName, authProviderRef }, tx);
    await createDefaultSettings(created.id, tx);
    await enrollUserInDefaultRoadmap(tx, created.id);
    return created;
  });

  return { user, created: true };
}
