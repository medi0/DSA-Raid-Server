import type { SolveEventResponse, LevelStateResponse } from "@dsa-raid/schemas";
import { levelForTotalXp } from "../services/xp-rules.service";

/**
 * Composes the solve-event response (08_API_Design.md §6.2 — "the
 * most important response shape in the contract"), mirroring
 * roadmap-content/types/roadmap-content.types.ts's toXResponse
 * pattern. `streak`/`achievementsUnlocked` are omitted, per
 * packages/schemas/src/progress/mark-solved.schema.ts's Phase 3
 * scope note — not fabricated, not populated until Phase 4/5.
 */
export function toSolveEventResponse(params: {
  problemId: string;
  status: "solved" | "unsolved";
  xpGranted: number;
  totalXp: number;
}): SolveEventResponse {
  return {
    problemId: params.problemId,
    status: params.status,
    xpGranted: params.xpGranted,
    totalXp: params.totalXp,
    level: levelForTotalXp(params.totalXp)
  };
}

export function toLevelStateResponse(totalXp: number): LevelStateResponse {
  return { totalXp, level: levelForTotalXp(totalXp) };
}
