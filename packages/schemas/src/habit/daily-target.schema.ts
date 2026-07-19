import { z } from "zod";

/**
 * Response for GET /users/me/daily-target (08_API_Design.md §7.4,
 * FR11). `target` is included alongside `targetMet` — 08_API_Design.md
 * §7.4 only names "problems solved today, target-met status," but
 * exposing the numeric target the client is comparing against costs
 * nothing and is the natural, additive extension point
 * 03_Features.md §4.5 (V1.1 configurable daily goal) and
 * 05_Database.md §4.12 ("the natural extension point for a
 * configurable daily goal... without changing this entity's shape")
 * already anticipated — a client hardcoding "1" today would silently
 * break the day V1.1 makes it configurable per-user; reading it from
 * this response never will.
 */
export const dailyTargetResponseSchema = z.object({
  date: z.string(),
  solvedCount: z.number().int().nonnegative(),
  target: z.number().int().positive(),
  targetMet: z.boolean()
});
export type DailyTargetResponse = z.infer<typeof dailyTargetResponseSchema>;
