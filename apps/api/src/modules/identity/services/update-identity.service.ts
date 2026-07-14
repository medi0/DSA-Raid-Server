import type { User } from "@prisma/client";
import { findUserById, updateDisplayName } from "../repository/user.repository";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * Backs PATCH /users/me (08_API_Design.md §7.1). Phase 1's only
 * mutable identity field is displayName, per 03_Features.md §1.1 and
 * 10_Project_Structure.md's field naming — profileVisibility lives on
 * AccountSettings and is Phase 6 scope (settings surface, per
 * 03_Features.md §10.1), not this endpoint.
 */
export async function updateDisplayNameForUser(
  userId: string,
  displayName: string
): Promise<User> {
  const existing = await findUserById(userId);
  if (!existing) {
    throw new NotFoundError("User not found.");
  }
  return updateDisplayName(userId, displayName);
}
