import type { LevelStateResponse } from "@dsa-raid/schemas";
import { sumActiveXpForUser } from "../repository/xp-ledger.repository";
import { toLevelStateResponse } from "../types/progression.types";

/**
 * GET /users/me/level (08_API_Design.md §7.3, FR6) — a standalone
 * read of the composed LevelState, independent of a solve action.
 */
export async function getUserLevel(userId: string): Promise<LevelStateResponse> {
  const totalXp = await sumActiveXpForUser(userId);
  return toLevelStateResponse(totalXp);
}
