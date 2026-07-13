/**
 * Canonical "calendar day" definition for streak/daily-target logic.
 *
 * OPEN QUESTION (carried from 05_Database.md § Open Questions and
 * 09_Tech_Stack.md § Open Questions): time-zone / day-boundary semantics
 * for streaks are NOT YET RESOLVED. This stub currently uses UTC as a
 * placeholder so Phase 3-4 code has something to import, but this must
 * be revisited before Habit Engine (Phase 4) ships, per
 * 11_Implementation_Roadmap.md's explicit flag on this exact question.
 */
export function currentCalendarDateUTC(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
