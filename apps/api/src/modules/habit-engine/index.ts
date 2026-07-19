/**
 * Public interface for the "habit-engine" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * Populated in Phase 4 (11_Implementation_Roadmap.md §4):
 * - `habitEngineRoutes` is registered once in server.ts.
 * - `recordSolveActivity` is the sanctioned WRITE entry point other
 *   modules use to notify Habit Engine of a genuine new solve event
 *   (06_System_Architecture.md §8's "P->>H: Notify solve event" step)
 *   — Progression's solve-problem.service.ts calls this exactly once
 *   per real, new solve, and MUST NOT call it for an idempotent
 *   repeat-solve or for any part of the unmark/reversal flow (per
 *   06_System_Architecture.md §8.1: unmark never touches StreakState/
 *   DailyActivityRecord).
 * - `getCurrentStreakSnapshot` is the sanctioned READ-ONLY accessor
 *   for any module that needs to display a user's current streak
 *   without advancing it — used by Progression for the
 *   idempotent-repeat-solve branch and the entire unmark flow.
 *
 * No module ever imports habit-engine/repository or
 * habit-engine/services directly — only Habit Engine's own
 * routes/services write to StreakState/DailyActivityRecord
 * (write-isolation rule, 06_System_Architecture.md §4.2).
 */
export { habitEngineRoutes } from "./routes";
export { recordSolveActivity } from "./services/record-solve-activity.service";
export { getCurrentStreakSnapshot } from "./services/get-streak.service";
