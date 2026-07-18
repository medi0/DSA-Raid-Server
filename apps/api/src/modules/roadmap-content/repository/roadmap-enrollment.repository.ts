import type { Prisma, RoadmapEnrollment } from "@prisma/client";
import { prisma } from "../../../db/prisma-client";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * Owns writes and Phase-2-scoped reads for `roadmap_enrollments`
 * (05_Database.md §4.6). Phase 1 added enrollment creation as part of
 * the signup transaction (06_System_Architecture.md §7.3); Phase 2
 * adds the single read needed for roadmap browsing
 * (findActiveEnrollmentForUser, below) — listing/managing multiple
 * enrollments remains out of scope until roadmap plurality
 * (03_Features.md §2.6, Future) is actually built.
 */

/**
 * Resolves the single default roadmap every new user is auto-enrolled
 * into (FR2, `03_Features.md §1.3`). MVP has exactly one Roadmap row
 * (05_Database.md §9: "at most one active RoadmapEnrollment per user
 * in MVP"), seeded via prisma/seed/seed.ts. Throws rather than
 * silently picking an arbitrary row if none exists, so a missing seed
 * fails loudly in development instead of silently omitting FR2's
 * guarantee.
 */
async function resolveDefaultRoadmapId(
  client: Prisma.TransactionClient
): Promise<string> {
  const roadmap = await client.roadmap.findFirst({
    where: { active: "active" },
    orderBy: { id: "asc" }
  });
  if (!roadmap) {
    throw new NotFoundError(
      "No active Roadmap exists to enroll new users into. Run `pnpm --filter @dsa-raid/api exec prisma db seed` first."
    );
  }
  return roadmap.id;
}

/**
 * Resolves a user's single active RoadmapEnrollment (05_Database.md
 * §9: "at most one active RoadmapEnrollment per user in MVP"). Backs
 * GET /roadmaps/current and everything scoped to "the current
 * roadmap" (08_API_Design.md §7.2). Every signed-up user has exactly
 * one by the Phase 1 signup-transaction guarantee — returns null only
 * if that invariant was somehow violated, which callers treat as an
 * honest NotFoundError rather than assuming it can't happen.
 */
export async function findActiveEnrollmentForUser(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<RoadmapEnrollment | null> {
  return client.roadmapEnrollment.findFirst({
    where: { userId, active: "active" }
  });
}

/**
 * Creates the user's default RoadmapEnrollment. MUST be called with
 * the same transaction client used for the User + AccountSettings
 * writes in provision-user.service.ts, so a user is never left
 * authenticated-but-unenrolled if any part of the transaction fails
 * (06_System_Architecture.md §7.3).
 */
export async function createDefaultEnrollment(
  client: Prisma.TransactionClient,
  userId: string
): Promise<RoadmapEnrollment> {
  const roadmapId = await resolveDefaultRoadmapId(client);
  return client.roadmapEnrollment.create({
    data: { userId, roadmapId, active: "active" }
  });
}
