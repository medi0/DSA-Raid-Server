import type { DifficultyTier } from "@prisma/client";

/**
 * PROVISIONAL balancing values (04_Game_Design.md §13, §5; explicitly
 * carried as an Open Question in that document and in
 * 05_Database.md/11_Implementation_Roadmap.md: "exact XP-per-
 * difficulty-tier values and level curve shape... deferred to a
 * pre-launch balancing pass"). Phase 3's job is to make the
 * *computation mechanism* exist and be exercised
 * (11_Implementation_Roadmap.md §4 Phase 3), not to finalize numbers
 * — these are deliberately simple, monotonic, and easy to retune
 * later without a data migration (XP amounts are already recorded
 * per-entry in XPLedgerEntry at grant time, per 05_Database.md §4.5's
 * boundary note, so changing these constants later never rewrites
 * previously-earned XP).
 */
const XP_BY_DIFFICULTY: Record<DifficultyTier, number> = {
  easy: 10,
  medium: 20,
  hard: 30
};

/** Difficulty-weighted XP for a solve (FR5, Core Philosophy #2 — harder problems worth more, never gatekept). */
export function xpForDifficulty(difficulty: DifficultyTier): number {
  return XP_BY_DIFFICULTY[difficulty];
}

/**
 * PROVISIONAL level curve: level = floor(sqrt(totalXp / 25)) + 1.
 * XP required to reach level n (n ≥ 1) is 25 * (n-1)^2 — level 2 at
 * 25 XP (roughly one medium or ~2-3 easy solves), each subsequent
 * level requiring progressively more, per §13 principle 1 ("early
 * progression must be fast... err toward generous early rewards")
 * and principle 2 ("each level requires somewhat more XP than the
 * last"). A pure function of totalXp, never independently stored
 * (05_Database.md §4.10 — LevelState is a derived projection, not a
 * second source of truth).
 */
export function levelForTotalXp(totalXp: number): number {
  return Math.floor(Math.sqrt(totalXp / 25)) + 1;
}
