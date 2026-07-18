import { PrismaClient } from "@prisma/client";

/**
 * Content-administration seeding (10_Project_Structure.md §8).
 *
 * PHASE 2 SCOPE: seeds the default Roadmap (Phase 1) plus a minimal,
 * representative Topic/Problem subset — 2-3 topics, a handful of
 * problems spanning all three difficulty tiers — per
 * 11_Implementation_Roadmap.md §4 Phase 2's Development Principle 8:
 * "a minimal seeded dataset... must exist before Progression can be
 * meaningfully tested — full content population can lag the code
 * that consumes it." Full Striver A2Z content population is
 * explicitly NOT this document's job (03_Features.md §1.3's "content
 * administration" is out of scope for MVP per 01_PRD.md §7) — it
 * continues in parallel, independent of this seed script's shape.
 *
 * Idempotent: safe to run against an already-seeded database (used
 * by both local dev and CI, per 09_Tech_Stack.md §6.14). Topics and
 * problems are matched by (roadmapId, name) / (topicId, title) so
 * re-running never creates duplicates.
 */
const prisma = new PrismaClient();

const DEFAULT_ROADMAP_NAME = "Striver A2Z";

interface SeedProblem {
  title: string;
  difficulty: "easy" | "medium" | "hard";
  externalUrl?: string;
}

interface SeedTopic {
  name: string;
  problems: SeedProblem[];
}

// Minimal representative subset (11_Implementation_Roadmap.md §4
// Phase 2) — real topic names from Striver A2Z's structure, but not
// the full ~450-problem roadmap. Every difficulty tier is represented
// so Phase 3's difficulty-weighted XP (04_Game_Design.md §5) has
// something real to compute against as soon as it's built.
const SEED_TOPICS: SeedTopic[] = [
  {
    name: "Arrays",
    problems: [
      { title: "Find the largest element in an array", difficulty: "easy" },
      { title: "Second largest element in an array", difficulty: "easy" },
      { title: "Rotate array by K places", difficulty: "medium" },
      { title: "Kadane's Algorithm — maximum subarray sum", difficulty: "medium" },
      { title: "Merge overlapping subintervals", difficulty: "hard" }
    ]
  },
  {
    name: "Binary Search",
    problems: [
      { title: "Binary search on a sorted array", difficulty: "easy" },
      { title: "Find first and last occurrence of an element", difficulty: "medium" },
      { title: "Search in a rotated sorted array", difficulty: "medium" },
      { title: "Median of two sorted arrays", difficulty: "hard" }
    ]
  },
  {
    name: "Linked List",
    problems: [
      { title: "Reverse a singly linked list", difficulty: "easy" },
      { title: "Detect a cycle in a linked list", difficulty: "medium" },
      { title: "Merge two sorted linked lists", difficulty: "medium" }
    ]
  }
];

async function seedRoadmap(): Promise<string> {
  const existing = await prisma.roadmap.findFirst({
    where: { name: DEFAULT_ROADMAP_NAME }
  });

  if (existing) {
    console.log(`Seed: Roadmap "${DEFAULT_ROADMAP_NAME}" already exists (${existing.id}) — skipping.`);
    return existing.id;
  }

  const roadmap = await prisma.roadmap.create({
    data: {
      name: DEFAULT_ROADMAP_NAME,
      description: "Default MVP roadmap (00_Vision.md §1).",
      active: "active"
    }
  });

  console.log(`Seed: created default Roadmap "${roadmap.name}" (${roadmap.id}).`);
  return roadmap.id;
}

async function seedTopicsAndProblems(roadmapId: string): Promise<void> {
  for (let topicIndex = 0; topicIndex < SEED_TOPICS.length; topicIndex++) {
    const seedTopic = SEED_TOPICS[topicIndex]!;

    let topic = await prisma.topic.findFirst({
      where: { roadmapId, name: seedTopic.name }
    });

    if (!topic) {
      topic = await prisma.topic.create({
        data: { roadmapId, name: seedTopic.name, position: topicIndex }
      });
      console.log(`Seed: created Topic "${topic.name}" (${topic.id}).`);
    }

    for (let problemIndex = 0; problemIndex < seedTopic.problems.length; problemIndex++) {
      const seedProblem = seedTopic.problems[problemIndex]!;

      const existingProblem = await prisma.problem.findFirst({
        where: { topicId: topic.id, title: seedProblem.title }
      });

      if (existingProblem) continue;

      const problem = await prisma.problem.create({
        data: {
          topicId: topic.id,
          title: seedProblem.title,
          difficulty: seedProblem.difficulty,
          position: problemIndex,
          externalUrl: seedProblem.externalUrl
        }
      });
      console.log(`Seed:   created Problem "${problem.title}" (${problem.id}).`);
    }
  }
}

async function main() {
  const roadmapId = await seedRoadmap();
  await seedTopicsAndProblems(roadmapId);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
