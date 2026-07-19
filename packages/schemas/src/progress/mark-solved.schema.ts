import { z } from "zod";

/**
 * Request/response for POST /problems/{problemId}/progress
 * (08_API_Design.md §7.3). No XP or streak value is ever
 * client-supplied — only the response is server-computed
 * (06_System_Architecture.md §6.1).
 */
export const markSolvedRequestSchema = z.object({}).strict();

/**
 * PHASE 3 SCOPE NOTE (superseded in part by Phase 4, see below):
 * `streak` and `achievementsUnlocked` were BOTH intentionally
 * OPTIONAL, unpopulated, in Phase 3's response.
 *
 * 08_API_Design.md §6.2 specifies the *eventual* full composed
 * response (bundling XP, level, streak, and achievements in one
 * round trip). Phase 3 shipped before Habit Engine or Achievements
 * existed, so returning a hardcoded `{ current: 0, longest: 0 }`
 * would have been indistinguishable from a real, currently-zero
 * streak — exactly the kind of fabricated progress signal Design
 * Principle #7 and NFR6 forbid. Making both fields optional (rather
 * than omitting them from the contract) was chosen specifically so
 * each could be populated later as a genuinely additive change per
 * 08_API_Design.md §14 — no version bump, no breaking change for
 * anything already handling `undefined`.
 *
 * PHASE 4: Habit Engine now exists, so `streak` is populated on every
 * response (solve, idempotent-repeat-solve, and unmark all include
 * the caller's real, current streak — see
 * progression/services/{solve-problem,unmark-problem}.service.ts).
 * This is exactly the additive change the paragraph above
 * anticipated: existing clients already handling `undefined` simply
 * start receiving a real value, which is why `streak` below is no
 * longer `.optional()`.
 *
 * `achievementsUnlocked` remains optional/unpopulated — Achievements
 * (Phase 5) does not exist yet, and populating it now would be the
 * same fabrication problem this note originally described. Phase 4
 * does not touch this field, per project convention against doing
 * other phases' work.
 */
export const solveEventResponseSchema = z.object({
  problemId: z.string(),
  status: z.enum(["solved", "unsolved"]),
  xpGranted: z.number().int().nonnegative(),
  totalXp: z.number().int().nonnegative(),
  level: z.number().int().positive(),
  streak: z.object({
    current: z.number().int().nonnegative(),
    longest: z.number().int().nonnegative()
  }),
  achievementsUnlocked: z
    .array(z.object({ id: z.string(), name: z.string() }))
    .optional()
});
export type SolveEventResponse = z.infer<typeof solveEventResponseSchema>;
