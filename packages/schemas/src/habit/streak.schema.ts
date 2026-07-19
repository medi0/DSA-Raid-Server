import { z } from "zod";

/**
 * Response for GET /users/me/streak (08_API_Design.md §7.4, FR9/FR10/
 * FR12). Deliberately has NO lapse-length or "days missed" field —
 * per 05_Database.md §4.11 and 04_Game_Design.md §6-7's non-punitive
 * design, a 2-day and a 2-month lapse must be indistinguishable to
 * the client. `lastActiveDate` is included because 08_API_Design.md
 * §7.4 names it explicitly ("current streak, longest streak,
 * last-active date"), but it is a single date, not a duration — it
 * cannot itself be used to compute or display a lapse length without
 * the client doing its own "days since" subtraction, which no MVP UI
 * surface does (07_UX_Principles.md P3/P4 — absence of activity is
 * depicted neutrally, never with alarm styling).
 *
 * `current` reflects the HONEST, as-of-now state (habit-engine's
 * get-streak.service.ts projects a stale stored streak down to 0 at
 * read time if the user has since lapsed) — never a stale stored
 * value, per NFR6/Design Principle #7.
 */
export const streakStateResponseSchema = z.object({
  current: z.number().int().nonnegative(),
  longest: z.number().int().nonnegative(),
  lastActiveDate: z.string().nullable()
});
export type StreakStateResponse = z.infer<typeof streakStateResponseSchema>;
