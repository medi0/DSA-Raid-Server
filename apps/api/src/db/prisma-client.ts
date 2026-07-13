import { PrismaClient } from "@prisma/client";

/**
 * The ONLY place the Prisma client is instantiated. Module
 * repository/ files import from here — never instantiate PrismaClient
 * elsewhere (10_Project_Structure.md §5.2, §5.6).
 */
export const prisma = new PrismaClient();
