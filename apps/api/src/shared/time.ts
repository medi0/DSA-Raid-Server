/**
 * Canonical "calendar day" definition for streak/daily-target logic —
 * the ONE place this is defined, per 06_System_Architecture.md §13
 * ("no module may independently invent its own definition of calendar
 * day"). Habit Engine (Phase 4) is the first and only consumer.
 *
 * RESOLVED, Phase 4 (carried from 05_Database.md § Open Questions,
 * 09_Tech_Stack.md § Open Questions, 11_Implementation_Roadmap.md §
 * Open Questions — all three explicitly deferred this to "no later
 * than Phase 4" without prescribing the answer):
 *
 * DECISION: a "calendar day" is the UTC date, identical for every
 * user regardless of their device/account time zone. Per-user local
 * time zones are NOT modeled in this schema (User has no timezone
 * field, and adding one is a schema change outside this phase's
 * scope) — introducing per-user day boundaries now would require that
 * schema change plus re-deriving this function's contract, which is a
 * bigger decision than Phase 4's job (11_Implementation_Roadmap.md §1:
 * "does not redefine any prior decision"). UTC is simple, consistent,
 * and deterministic to test.
 *
 * ACCEPTED TRADE-OFF: a user whose local midnight falls mid-UTC-day
 * may experience their "today" flipping at a time that doesn't match
 * their wall clock (e.g. 4pm or 8pm local, depending on time zone).
 * This does NOT violate the non-punitive design (04_Game_Design.md
 * §6-7) — the boundary is simply drawn somewhere, and wherever it's
 * drawn, a solve on either side of it still counts, a lapse still
 * resets identically regardless of length, and nothing about *how*
 * the boundary is chosen changes those guarantees. Revisit trigger:
 * real user reports of streak loss "at the wrong time" would justify
 * a future per-user-timezone ADR — flagged in 12_Decisions.md rather
 * than resolved speculatively here.
 */
export function currentCalendarDateUTC(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Whole-day difference between two UTC calendar dates (as produced by
 * currentCalendarDateUTC / stored DATE columns), `b - a`, in days.
 * Used by Habit Engine's streak-continuation logic
 * (record-solve-activity.service.ts) to distinguish "same day" (0),
 * "consecutive day" (1), and "any lapse" (>=2) — the only three cases
 * 04_Game_Design.md §6-7's non-punitive design cares about; lapse
 * *length* beyond ">=2" is deliberately never computed or stored.
 */
export function calendarDaysBetween(a: Date, b: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}
