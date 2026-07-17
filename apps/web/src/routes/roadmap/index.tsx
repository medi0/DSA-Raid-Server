import { useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useQuery } from "@tanstack/react-query";
import { getCurrentRoadmap, listTopics, listProblems } from "../../api-client/roadmap";

/**
 * Roadmap/Home destination (07_UX_Principles.md §3.1 item 1) — the
 * default landing surface after onboarding and on every return visit
 * (NAV1). Phase 2 (11_Implementation_Roadmap.md §4): a signed-up user
 * sees their assigned roadmap's real structure and can browse topics
 * and problems.
 *
 * PHASE 2 SCOPE: each problem row renders a disabled checkbox — a
 * static, non-functional "solved/unsolved visual indication" per this
 * phase's explicit scope note ("still non-functional toggle at this
 * point; the write path comes in Phase 3"). There is no solved data
 * to reflect yet (see packages/schemas/src/roadmap/roadmap.schema.ts's
 * header for why), so every row renders identically — this is not a
 * bug, it becomes real once Phase 3's mark-solved endpoint exists.
 */
export function RoadmapRoute() {
  const { getToken } = useAuth();
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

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
  items
}: {
  isPending: boolean;
  isError: boolean;
  items?: { id: string; title: string; difficulty: string; externalUrl: string | null }[];
}) {
  if (isPending) return <p>Loading problems…</p>;
  if (isError) return <p>Couldn&apos;t load problems for this topic.</p>;

  return (
    <ul>
      {items?.map((problem) => (
        <li key={problem.id}>
          <label>
            {/* Non-functional in Phase 2 — see file header. */}
            <input type="checkbox" checked={false} disabled />
            {problem.title} ({problem.difficulty})
          </label>
        </li>
      ))}
    </ul>
  );
}
