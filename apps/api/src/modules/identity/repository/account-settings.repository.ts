import type { AccountSettings, Prisma } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";

/**
 * Owns all reads/writes to `account_settings` (05_Database.md §4.2).
 */

export function createDefaultSettings(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<AccountSettings> {
  // profileVisibility defaults to "public" and publicProfileId is
  // auto-generated (@default(uuid())) at the schema level — sane
  // defaults created alongside User at signup, per 05_Database.md §4.2
  // Lifecycle: "Created alongside User at signup with sane defaults".
  return client.accountSettings.create({ data: { userId } });
}

export function findSettingsByUserId(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<AccountSettings | null> {
  return client.accountSettings.findUnique({ where: { userId } });
}
