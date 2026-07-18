import { z } from "zod";
import { paginationEnvelope } from "../common/pagination.schema";

/**
 * Roadmap Content resource group (08_API_Design.md §4, §7.2). Backs
 * the three Phase 2 read endpoints (11_Implementation_Roadmap.md §4):
 * GET /roadmaps/current, GET /roadmaps/current/topics,
 * GET /roadmaps/current/topics/{topicId}/problems.
 *
 * PHASE 2 SCOPE NOTE: `problemSchema` intentionally has no `status`
 * field, and `topicSchema` has no solved/unsolved aggregate. The
 * full 08_API_Design.md §7.2 endpoint descriptions anticipate that
 * annotation ("each annotated with the requesting user's
 * ProblemProgress status"), but ProblemProgress is owned by the
 * Progression module (05_Database.md §3), which does not exist until
 * Phase 3 (11_Implementation_Roadmap.md §4 Phase 3). Per the
 * module-boundary write/read-isolation rule (06_System_Architecture.md
 * §4.2, 10_Project_Structure.md §5.2), Roadmap Content cannot query
 * `problem_progress` directly — there is no Progression read
 * interface yet to import from. This matches the roadmap's own Phase
 * 2 framing: "solved/unsolved visual indication (still non-functional
 * toggle at this point; the write path comes in Phase 3)." The
 * `status` field (and `/roadmaps/current/completion`, which has the
 * same dependency) are added when Phase 3 gives Roadmap Content a
 * read interface to compose against — additive, non-breaking per
 * 08_API_Design.md §14.
 */

export const roadmapSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable()
});

export const currentRoadmapResponseSchema = z.object({
  roadmap: roadmapSchema,
  enrollment: z.object({
    id: z.string(),
    enrolledAt: z.string()
  })
});

export const topicSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: z.number().int(),
  /** Count of active Problems in this topic — not a solved count (see file header). */
  problemCount: z.number().int()
});

export const topicsResponseSchema = paginationEnvelope(topicSchema);

export const difficultyTierSchema = z.enum(["easy", "medium", "hard"]);

export const problemSchema = z.object({
  id: z.string(),
  title: z.string(),
  difficulty: difficultyTierSchema,
  position: z.number().int(),
  externalUrl: z.string().nullable()
});

export const problemsResponseSchema = paginationEnvelope(problemSchema);

export type Roadmap = z.infer<typeof roadmapSchema>;
export type CurrentRoadmapResponse = z.infer<typeof currentRoadmapResponseSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type TopicsResponse = z.infer<typeof topicsResponseSchema>;
export type DifficultyTier = z.infer<typeof difficultyTierSchema>;
export type Problem = z.infer<typeof problemSchema>;
export type ProblemsResponse = z.infer<typeof problemsResponseSchema>;
