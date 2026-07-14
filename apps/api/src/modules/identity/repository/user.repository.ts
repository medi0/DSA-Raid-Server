import type { Prisma, User } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns all reads/writes to the `users` table (05_Database.md §4.1).
 * Per 10_Project_Structure.md §5.2, this is the ONLY file in the
 * Identity module allowed to query this table — services call these
 * functions, never `prisma.user` directly.
 */

export function findUserByAuthProviderRef(
  authProviderRef: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<User | null> {
  return client.user.findUnique({ where: { authProviderRef } });
}

export function findUserById(
  id: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<User | null> {
  return client.user.findUnique({ where: { id } });
}

export function createUser(
  input: { displayName: string; authProviderRef: string },
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<User> {
  return client.user.create({ data: input });
}

export function updateDisplayName(
  id: string,
  displayName: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<User> {
  return client.user.update({ where: { id }, data: { displayName } });
}

/**
 * Marks the account deleted rather than issuing the cascade directly
 * here — the cascading FK constraints already declared in the schema
 * (onDelete: Cascade, per 05_Database.md §6) do the actual cascade
 * when the row is hard-deleted. This function performs that hard
 * delete; status="deleted" is not currently used as a soft-delete
 * state for MVP (05_Database.md §4.1 lists it as a domain enum value,
 * but 03_Features.md §10.3's account deletion is the cascading,
 * irreversible kind — see delete-account.service.ts for the full
 * orchestration and rationale).
 */
export function hardDeleteUser(
  id: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<User> {
  return client.user.delete({ where: { id } });
}
