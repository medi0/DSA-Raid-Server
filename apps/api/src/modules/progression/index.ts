/**
 * Public interface for the "progression" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * Populated in Phase 3 (11_Implementation_Roadmap.md §4): the core
 * loop's routes, registered once in server.ts. No read interface is
 * exported yet — Habit Engine (Phase 4) and Achievements (Phase 5)
 * will need one (to read solve events / total XP), added when those
 * phases actually need it, not speculatively here, per the same
 * discipline roadmap-content's own Phase 2 note already established.
 */
export { progressionRoutes } from "./routes";
