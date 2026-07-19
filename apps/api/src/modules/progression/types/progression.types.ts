import type { SolveEventResponse, LevelStateResponse } from "@dsa-raid/schemas";
import { levelForTotalXp } from "../services/xp-rules.service";

/**
 * Composes the solve-event response (08_API_Design.md §6.2 — "the
 * most important response shape in the contract"), mirroring
 * roadmap-content/types/roadmap-content.types.ts's toXResponse
 * pattern.
 *
 * PHASE 4: `streak` is now a required parameter, always populated —
 * see mark-solved.schema.ts's updated Phase 4 note for why this is a
 * non-breaking, additive contract change. `achievementsUnlocked`
 * remains omitted; Achievements (Phase 5) doesn't exist yet.
 */
export function toSolveEventResponse(params: {
  problemId: string;
  status: "solved" | "unsolved";
  xpGranted: number;
  totalXp: number;
  streak: { current: number; longest: number };
}): SolveEventResponse {
  return {
    problemId: params.problemId,
    status: params.status,
    xpGranted: params.xpGranted,
    totalXp: params.totalXp,
    level: levelForTotalXp(params.totalXp),
    streak: params.streak
  };
}

export function toLevelStateResponse(totalXp: number): LevelStateResponse {
  return { totalXp, level: levelForTotalXp(totalXp) };
}
