import { z } from "zod";

/**
 * Response for GET /users/me/level (08_API_Design.md §7.3) — the
 * composed, derived `LevelState` view (05_Database.md §4.10). Also
 * embedded inline in `solveEventResponseSchema` (mark-solved.schema.ts)
 * so the two never drift into two different shapes for the same
 * derived data.
 */
export const levelStateResponseSchema = z.object({
  totalXp: z.number().int().nonnegative(),
  level: z.number().int().positive()
});
export type LevelStateResponse = z.infer<typeof levelStateResponseSchema>;
