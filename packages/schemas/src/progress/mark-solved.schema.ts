import { z } from "zod";

/**
 * Request/response for POST /problems/{problemId}/progress
 * (08_API_Design.md §7.3). No XP or streak value is ever
 * client-supplied — only the response is server-computed
 * (06_System_Architecture.md §6.1).
 */
export const markSolvedRequestSchema = z.object({}).strict();

/**
 * PHASE 3 SCOPE NOTE: `streak` and `achievementsUnlocked` are
 * intentionally OPTIONAL, not populated, in this response.
 *
 * 08_API_Design.md §6.2 specifies the *eventual* full composed
 * response (bundling XP, level, streak, and achievements in one
 * round trip), but 11_Implementation_Roadmap.md §4 builds Habit
 * Engine (streak) in Phase 4 and Achievements in Phase 5 — neither
 * module exists yet. Returning a hardcoded `{ current: 0, longest: 0
 * }` here would be indistinguishable from a real, currently-zero
 * streak once Phase 4 ships, which is exactly the kind of fabricated
 * progress signal Design Principle #7 and NFR6 forbid
 * (04_Game_Design.md §3 principle 6 — "every reward traces back to a
 * real learning action"; a field with no backing mechanism is the
 * inverse problem). Making the fields optional (rather than removing
 * them from the contract) lets Phase 4/5 populate them as a
 * genuinely additive change per 08_API_Design.md §14 — no version
 * bump, no breaking change for anything already handling `undefined`.
 * See 12_Decisions.md for this Phase 3 implementation note.
 */
export const solveEventResponseSchema = z.object({
  problemId: z.string(),
  status: z.enum(["solved", "unsolved"]),
  xpGranted: z.number().int().nonnegative(),
  totalXp: z.number().int().nonnegative(),
  level: z.number().int().positive(),
  streak: z
    .object({
      current: z.number().int().nonnegative(),
      longest: z.number().int().nonnegative()
    })
    .optional(),
  achievementsUnlocked: z
    .array(z.object({ id: z.string(), name: z.string() }))
    .optional()
});
export type SolveEventResponse = z.infer<typeof solveEventResponseSchema>;
