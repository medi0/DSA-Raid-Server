import { PrismaClient } from "@prisma/client";

/**
 * Content-administration seeding (10_Project_Structure.md §8).
 *
 * PHASE 1 SCOPE NOTE: this seeds exactly one Roadmap row — nothing
 * else. Phase 1's signup transaction (06_System_Architecture.md §7.3)
 * needs *a* Roadmap to satisfy RoadmapEnrollment's foreign key, but
 * Topic/Problem content population is explicitly Phase 2 scope
 * (11_Implementation_Roadmap.md §4, "minimal representative subset...
 * full Striver A2Z content population can continue in parallel
 * without blocking later phases"). Do NOT add Topic/Problem rows here
 * — that seeding belongs in this same file when Phase 2 begins, but
 * is deliberately not pulled forward now.
 *
 * Idempotent: safe to run against an already-seeded database (used
 * by both local dev and CI, per 09_Tech_Stack.md §6.14).
 */
const prisma = new PrismaClient();

const DEFAULT_ROADMAP_NAME = "Striver A2Z";

async function main() {
  const existing = await prisma.roadmap.findFirst({
    where: { name: DEFAULT_ROADMAP_NAME }
  });

  if (existing) {
    console.log(`Seed: Roadmap "${DEFAULT_ROADMAP_NAME}" already exists (${existing.id}) — skipping.`);
    return;
  }

  const roadmap = await prisma.roadmap.create({
    data: {
      name: DEFAULT_ROADMAP_NAME,
      description:
        "Default MVP roadmap (00_Vision.md §1). Topic/Problem content is populated in Phase 2.",
      active: "active"
    }
  });

  console.log(`Seed: created default Roadmap "${roadmap.name}" (${roadmap.id}).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
