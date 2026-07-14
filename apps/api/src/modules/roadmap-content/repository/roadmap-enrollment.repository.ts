import type { Prisma, RoadmapEnrollment } from "@prisma/client";
import { NotFoundError } from "../../../shared/errors/domain-error";

/**
 * Owns writes to `roadmap_enrollments` (05_Database.md §4.6). Phase 1
 * only needs enrollment creation as part of the signup transaction
 * (06_System_Architecture.md §7.3) — reading/listing enrollments for
 * roadmap browsing is Phase 2 scope (03_Features.md §1.3, §2.1) and
 * is deliberately NOT built here yet, per 11_Implementation_Roadmap.md
 * Development Principle 6 (don't pull later-phase scope forward).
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
