/**
 * Public interface for the "roadmap-content" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * Phase 1 exposed `enrollUserInDefaultRoadmap` for the signup
 * transaction. Phase 2 adds the module's routes (`roadmapContentRoutes`,
 * registered once in server.ts) for Topic/Problem browsing
 * (03_Features.md §2.1). No other module currently needs a read
 * interface into Roadmap Content's data (Progression will, starting
 * Phase 3, to validate a problem belongs to a user's enrollment
 * before recording a solve) — that export is added when Phase 3
 * actually needs it, not speculatively here.
 */
export { enrollUserInDefaultRoadmap } from "./services/enroll-default-roadmap.service";
export { roadmapContentRoutes } from "./routes";
