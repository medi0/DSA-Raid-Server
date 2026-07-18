/**
 * Public interface for the "roadmap-content" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * Phase 1 exposed `enrollUserInDefaultRoadmap` for the signup
 * transaction. Phase 2 adds the module's routes (`roadmapContentRoutes`,
 * registered once in server.ts) for Topic/Problem browsing
 * (03_Features.md §2.1). Phase 3 adds `resolveEnrolledProblem` — the
 * read interface Progression's core loop uses to validate a problem
 * belongs to the user's current roadmap enrollment before recording a
 * solve (05_Database.md §10), exactly as anticipated in this file's
 * Phase 2-era note. No other module needs a read interface into
 * Roadmap Content's data yet.
 */
export { enrollUserInDefaultRoadmap } from "./services/enroll-default-roadmap.service";
export { roadmapContentRoutes } from "./routes";
export { resolveEnrolledProblem } from "./services/resolve-enrolled-problem.service";
