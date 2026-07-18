import type { SolveEventResponse, LevelStateResponse } from "@dsa-raid/schemas";
import { apiFetch } from "./http";

/**
 * Progress resource group (08_API_Design.md §4, §7.3) — the core
 * loop. Same token-passing convention as session.ts/roadmap.ts.
 */

/** POST /problems/{problemId}/progress — mark a problem solved. */
export function markProblemSolved(
  token: string,
  problemId: string
): Promise<SolveEventResponse> {
  return apiFetch<SolveEventResponse>(`/problems/${problemId}/progress`, token, {
    method: "POST",
    body: JSON.stringify({})
  });
}

/** DELETE /problems/{problemId}/progress — unmark (fully reversible, FR4). */
export function unmarkProblemSolved(
  token: string,
  problemId: string
): Promise<SolveEventResponse> {
  return apiFetch<SolveEventResponse>(`/problems/${problemId}/progress`, token, {
    method: "DELETE"
  });
}

/** GET /users/me/level */
export function getMyLevel(token: string): Promise<LevelStateResponse> {
  return apiFetch<LevelStateResponse>("/users/me/level", token, { method: "GET" });
}
