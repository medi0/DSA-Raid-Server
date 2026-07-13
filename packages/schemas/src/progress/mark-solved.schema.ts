import { z } from "zod";

/**
 * Request/response for POST /problems/{problemId}/progress
 * (08_API_Design.md §7.3). No XP or streak value is ever
 * client-supplied — only the response is server-computed
 * (06_System_Architecture.md §6.1).
 */
export const markSolvedRequestSchema = z.object({}).strict();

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
  achievementsUnlocked: z.array(
    z.object({ id: z.string(), name: z.string() })
  )
});
export type SolveEventResponse = z.infer<typeof solveEventResponseSchema>;
