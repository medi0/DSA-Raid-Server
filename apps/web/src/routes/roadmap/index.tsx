import { useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useQuery } from "@tanstack/react-query";
import { getCurrentRoadmap, listTopics, listProblems } from "../../api-client/roadmap";
import { getMyLevel } from "../../api-client/progress";
import { getMyStreak, getMyDailyTarget } from "../../api-client/habit";
import { useMarkSolved } from "../../features/core-loop/use-mark-solved";

/**
 * Roadmap/Home destination (07_UX_Principles.md §3.1 item 1) — the
 * default landing surface after onboarding and on every return visit
 * (NAV1).
 *
 * PHASE 3 (11_Implementation_Roadmap.md §4): the checkbox from Phase
 * 2 is now wired to the real core-loop endpoints
 * (POST/DELETE /problems/{id}/progress) via useMarkSolved, with
 * optimistic UI (P10) — checked state flips immediately on click,
 * before the network round trip resolves, then reconciles (rolls
 * back on failure) against the server-confirmed response.
 *
 * KNOWN, DELIBERATE GAP: checked state is tracked in local component
 * state (`solvedIds`), not read back from GET
 * /roadmaps/current/topics/{id}/problems — that endpoint still omits
 * per-user status, exactly as it did in Phase 2 (see
 * roadmap.schema.ts's header comment). Annotating that read path with
 * real ProblemProgress status was intentionally left out of this
 * phase's scope (11_Implementation_Roadmap.md §4 Phase 3's stated
 * exit criteria cover the write path, not the roadmap-browsing read
 * path) to keep this phase's diff small and avoid touching Phase 2's
 * already-passing roadmap-content tests. Practical consequence:
 * checkmarks reset on page reload/topic reselection until that
 * annotation is added as a fast-follow. See 12_Decisions.md.
 */
export function RoadmapRoute() {
  const { getToken } = useAuth();
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [solvedIds, setSolvedIds] = useState<Set<string>>(new Set());
  const { solve, unmark } = useMarkSolved();

  const roadmapQuery = useQuery({
    queryKey: ["roadmap", "current"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return getCurrentRoadmap(token);
    }
  });

  const topicsQuery = useQuery({
    queryKey: ["roadmap", "current", "topics"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return listTopics(token);
    }
  });

  const problemsQuery = useQuery({
    queryKey: ["roadmap", "current", "topics", selectedTopicId, "problems"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return listProblems(token, selectedTopicId!);
    },
    enabled: selectedTopicId !== null
  });

  const levelQuery = useQuery({
    queryKey: ["users", "me", "level"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return getMyLevel(token);
    }
  });

  // PHASE 4: streak and daily-target, read via the same pattern as
  // levelQuery above. No dedicated "welcome back"/lapse-return screen
  // exists anywhere in this route, deliberately — per
  // 07_UX_Principles.md §4.3 and 04_Game_Design.md §7, a returning
  // user reads their streak through this exact same query, at this
  // exact same place, as a first-ever session would. The response
  // contract itself (StreakStateResponse) carries no lapse-length
  // field, so there is nothing here that even could render
  // differently based on how long a gap was.
  const streakQuery = useQuery({
    queryKey: ["users", "me", "streak"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return getMyStreak(token);
    }
  });

  const dailyTargetQuery = useQuery({
    queryKey: ["users", "me", "daily-target"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("No Clerk token available");
      return getMyDailyTarget(token);
    }
  });

  function handleToggle(problemId: string, currentlyChecked: boolean) {
    if (currentlyChecked) {
      // Optimistic rollback surface: flip immediately, revert on error.
      setSolvedIds((prev) => {
        const next = new Set(prev);
        next.delete(problemId);
        return next;
      });
      unmark.mutate(problemId, {
        onError: () =>
          setSolvedIds((prev) => new Set(prev).add(problemId))
      });
    } else {
      setSolvedIds((prev) => new Set(prev).add(problemId));
      solve.mutate(problemId, {
        onError: () =>
          setSolvedIds((prev) => {
            const next = new Set(prev);
            next.delete(problemId);
            return next;
          })
      });
    }
  }

  if (roadmapQuery.isPending || topicsQuery.isPending) {
    return (
      <div>
        <h1>Your Roadmap</h1>
        <p>Loading your roadmap…</p>
      </div>
    );
  }

  if (roadmapQuery.isError || topicsQuery.isError) {
    return (
      <div>
        <h1>Your Roadmap</h1>
        <p>We couldn&apos;t load your roadmap. Please try again.</p>
      </div>
    );
  }

  return (
    <div>
      <h1>{roadmapQuery.data.roadmap.name}</h1>
      {roadmapQuery.data.roadmap.description && (
        <p>{roadmapQuery.data.roadmap.description}</p>
      )}

      {/* Immediate, unmistakable acknowledgment (FR7, NFR1) — the
          server-confirmed level, refreshed on every settled solve/
          unmark via useMarkSolved's cache invalidation. */}
      {levelQuery.data && (
        <p>
          Level {levelQuery.data.level} · {levelQuery.data.totalXp} XP
        </p>
      )}

      {/* PHASE 4: streak + daily target (FR9, FR11), shown with the
          same tone regardless of whether the streak is 0 (a brand-new
          user or a lapsed one — indistinguishable, per P4/P3) or 12 —
          no color, icon, or copy here is conditioned on "at risk" or
          "about to lose it" (G2, 07_UX_Principles.md §11). */}
      {streakQuery.data && (
        <p>
          {streakQuery.data.current === 0
            ? "Solve a problem today to start a streak."
            : `${streakQuery.data.current}-day streak`}
          {streakQuery.data.longest > 0 && ` · Longest: ${streakQuery.data.longest}`}
        </p>
      )}
      {dailyTargetQuery.data && (
        <p>
          {dailyTargetQuery.data.targetMet
            ? "Today's goal is met — nice work."
            : `Solve ${dailyTargetQuery.data.target} problem${dailyTargetQuery.data.target === 1 ? "" : "s"} today to keep your streak going.`}
        </p>
      )}

      <h2>Topics</h2>
      <ul>
        {topicsQuery.data.items.map((topic) => (
          <li key={topic.id}>
            <button
              type="button"
              onClick={() =>
                setSelectedTopicId((current) =>
                  current === topic.id ? null : topic.id
                )
              }
            >
              {topic.name} ({topic.problemCount} problems)
            </button>

            {selectedTopicId === topic.id && (
              <ProblemsList
                isPending={problemsQuery.isPending}
                isError={problemsQuery.isError}
                items={problemsQuery.data?.items}
                solvedIds={solvedIds}
                onToggle={handleToggle}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProblemsList({
  isPending,
  isError,
  items,
  solvedIds,
  onToggle
}: {
  isPending: boolean;
  isError: boolean;
  items?: { id: string; title: string; difficulty: string; externalUrl: string | null }[];
  solvedIds: Set<string>;
  onToggle: (problemId: string, currentlyChecked: boolean) => void;
}) {
  if (isPending) return <p>Loading problems…</p>;
  if (isError) return <p>Couldn&apos;t load problems for this topic.</p>;

  return (
    <ul>
      {items?.map((problem) => {
        const checked = solvedIds.has(problem.id);
        return (
          <li key={problem.id}>
            <label>
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(problem.id, checked)}
              />
              {problem.title} ({problem.difficulty})
            </label>
          </li>
        );
      })}
    </ul>
  );
}
