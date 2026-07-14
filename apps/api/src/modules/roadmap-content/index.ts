/**
 * Public interface for the "roadmap-content" module (06_System_Architecture.md §4.2).
 * Other modules may ONLY import from this file — never from
 * routes/, services/, or repository/ directly (10_Project_Structure.md §5.2).
 *
 * Phase 1 exposes only what the signup transaction needs (default
 * enrollment, 06_System_Architecture.md §7.3). Topic/Problem browsing
 * reads (03_Features.md §2.1) are added here in Phase 2 — this file
 * is intentionally NOT fully populated yet.
 */
export { enrollUserInDefaultRoadmap } from "./services/enroll-default-roadmap.service";
