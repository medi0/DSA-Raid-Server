import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/clerk-react";
import { markProblemSolved, unmarkProblemSolved } from "../../api-client/progress";
import type { SolveEventResponse } from "@dsa-raid/schemas";

/**
 * The core loop's mark-solved interaction (07_UX_Principles.md §4.2,
 * 10_Project_Structure.md §6.4): "the single most product-critical
 * piece of frontend code in the repository." A reusable hook — not
 * baked into the Roadmap route alone — so NAV2's "core loop reachable
 * outside the Roadmap destination" requirement stays structurally
 * easy to satisfy later (10_Project_Structure.md §6.2).
 *
 * Implements optimistic UI with honest reconciliation (P10,
 * 06_System_Architecture.md §6.2, ADR-008): the caller flips its
 * local checked state the instant the click happens (see
 * routes/roadmap/index.tsx), before the network round trip resolves.
 * TanStack Query's mutation lifecycle gives the caller `isPending`/
 * `isError` to reconcile that optimistic state against — this hook
 * does not itself touch component state; it only exposes the
 * server-confirmed result (`data`) and failure state (`isError`) for
 * the caller to reconcile against, so there is exactly one place
 * (the route) tracking what's actually rendered.
 *
 * `["users", "me", "level"]` is invalidated on settle so any other
 * surface showing the level (e.g., a future persistent level badge)
 * picks up the authoritative post-solve total rather than a stale
 * cached read — consistent with server-as-sole-source-of-truth
 * (ADR-008) and the write-through cache-invalidation principle
 * (06_System_Architecture.md §9.2 item 2).
 *
 * PHASE 4: `["users", "me", "streak"]` and `["users", "me",
 * "daily-target"]` are invalidated the same way — a solve/unmark can
 * change either (a genuine new solve advances the streak and the
 * daily count; an unmark leaves both untouched but the response's own
 * `streak` field is already fresh from the mutation result, this
 * invalidation is for any OTHER surface reading the same queries,
 * e.g. a persistent streak badge, so it never shows a stale value
 * after this component's own mutation settles).
 */
export function useMarkSolved() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const invalidateHabitAndProgressionQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["users", "me", "level"] });
    queryClient.invalidateQueries({ queryKey: ["users", "me", "streak"] });
    queryClient.invalidateQueries({ queryKey: ["users", "me", "daily-target"] });
  };

  const solve = useMutation<SolveEventResponse, Error, string>({
    mutationFn: async (problemId: string) => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return markProblemSolved(token, problemId);
    },
    onSettled: invalidateHabitAndProgressionQueries
  });

  const unmark = useMutation<SolveEventResponse, Error, string>({
    mutationFn: async (problemId: string) => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return unmarkProblemSolved(token, problemId);
    },
    onSettled: invalidateHabitAndProgressionQueries
  });

  return { solve, unmark };
}
