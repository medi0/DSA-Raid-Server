import type { Prisma } from "@prisma/client";
import { createDefaultEnrollment } from "../repository/roadmap-enrollment.repository";

/**
 * Public entry point for other modules (Identity) to trigger default
 * enrollment as part of the signup transaction. Only this module's
 * own repository writes RoadmapEnrollment rows — Identity calls this
 * function rather than touching roadmap-content's tables directly,
 * per the write-isolation rule in 06_System_Architecture.md §4.2.
 */
export async function enrollUserInDefaultRoadmap(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await createDefaultEnrollment(tx, userId);
}
