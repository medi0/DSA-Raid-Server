import type { User } from "@prisma/client";
import type { UserResponse } from "@dsa-raid/schemas";

/**
 * Maps the Prisma row to the composed, public-safe response shape.
 * Per 06_System_Architecture.md §12 principle 4, internal fields
 * (authProviderRef) are never included in any response.
 */
export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    displayName: user.displayName,
    status: user.status,
    createdAt: user.createdAt.toISOString()
  };
}
