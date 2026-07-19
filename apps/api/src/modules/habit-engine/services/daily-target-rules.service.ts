/**
 * MVP's single fixed daily target (04_Game_Design.md §9: "solve at
 * least one problem today"). Deliberately a plain constant, not
 * per-user configurable — 03_Features.md §4.5's configurable daily
 * goal is explicitly V1.1, not this phase's scope. Every caller reads
 * this value rather than hardcoding `1` inline, so the eventual V1.1
 * change (reading a per-user target instead) touches one place.
 */
export const DAILY_TARGET_PROBLEMS = 1;
