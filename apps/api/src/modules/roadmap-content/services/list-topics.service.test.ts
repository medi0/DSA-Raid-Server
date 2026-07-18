import { describe, it, expect, vi, beforeEach } from "vitest";

const findActiveEnrollmentForUser = vi.fn();
const listTopicsByRoadmapId = vi.fn();
const countActiveProblemsByTopicIds = vi.fn();

vi.mock("../repository/roadmap-enrollment.repository", () => ({
  findActiveEnrollmentForUser: (...args: unknown[]) =>
    findActiveEnrollmentForUser(...args)
}));

vi.mock("../repository/topic.repository", () => ({
  listTopicsByRoadmapId: (...args: unknown[]) => listTopicsByRoadmapId(...args)
}));

vi.mock("../repository/problem.repository", () => ({
  countActiveProblemsByTopicIds: (...args: unknown[]) =>
    countActiveProblemsByTopicIds(...args)
}));

// Imported after mocks are registered, per Vitest hoisting semantics.
import { listCurrentRoadmapTopics } from "./list-topics.service";

describe("listCurrentRoadmapTopics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws NotFoundError when the user has no active enrollment", async () => {
    findActiveEnrollmentForUser.mockResolvedValue(null);

    await expect(
      listCurrentRoadmapTopics("user-1", { limit: 50 })
    ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });

    expect(listTopicsByRoadmapId).not.toHaveBeenCalled();
  });

  it("attaches problemCount per topic and reports hasMore=false when everything fits on one page", async () => {
    findActiveEnrollmentForUser.mockResolvedValue({
      id: "enrollment-1",
      roadmapId: "roadmap-1",
      userId: "user-1"
    });
    listTopicsByRoadmapId.mockResolvedValue([
      { id: "topic-1", name: "Arrays", position: 0, roadmapId: "roadmap-1" },
      { id: "topic-2", name: "Binary Search", position: 1, roadmapId: "roadmap-1" }
    ]);
    countActiveProblemsByTopicIds.mockResolvedValue(
      new Map([
        ["topic-1", 5],
        ["topic-2", 4]
      ])
    );

    const result = await listCurrentRoadmapTopics("user-1", { limit: 50 });

    expect(listTopicsByRoadmapId).toHaveBeenCalledWith("roadmap-1", { limit: 50 });
    expect(result.hasMore).toBe(false);
    expect(result.nextCursor).toBeNull();
    expect(result.items).toEqual([
      { id: "topic-1", name: "Arrays", position: 0, roadmapId: "roadmap-1", problemCount: 5 },
      { id: "topic-2", name: "Binary Search", position: 1, roadmapId: "roadmap-1", problemCount: 4 }
    ]);
  });

  it("defaults a topic's problemCount to 0 when the count map has no entry for it", async () => {
    findActiveEnrollmentForUser.mockResolvedValue({
      id: "enrollment-1",
      roadmapId: "roadmap-1",
      userId: "user-1"
    });
    listTopicsByRoadmapId.mockResolvedValue([
      { id: "topic-empty", name: "Empty Topic", position: 0, roadmapId: "roadmap-1" }
    ]);
    countActiveProblemsByTopicIds.mockResolvedValue(new Map());

    const result = await listCurrentRoadmapTopics("user-1", { limit: 50 });

    expect(result.items[0]?.problemCount).toBe(0);
  });

  it("slices to `limit` and reports hasMore=true when the repository returns limit+1 rows", async () => {
    findActiveEnrollmentForUser.mockResolvedValue({
      id: "enrollment-1",
      roadmapId: "roadmap-1",
      userId: "user-1"
    });
    listTopicsByRoadmapId.mockResolvedValue([
      { id: "topic-1", name: "A", position: 0, roadmapId: "roadmap-1" },
      { id: "topic-2", name: "B", position: 1, roadmapId: "roadmap-1" }
    ]);
    countActiveProblemsByTopicIds.mockResolvedValue(new Map());

    const result = await listCurrentRoadmapTopics("user-1", { limit: 1 });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe("topic-1");
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBe("topic-1");
  });
});
