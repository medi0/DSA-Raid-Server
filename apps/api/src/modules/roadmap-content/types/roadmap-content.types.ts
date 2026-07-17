import type { Roadmap, RoadmapEnrollment, Topic, Problem } from "@prisma/client";
import type {
  Roadmap as RoadmapResponse,
  CurrentRoadmapResponse,
  Topic as TopicResponse,
  Problem as ProblemResponse
} from "@dsa-raid/schemas";

/**
 * Maps Prisma rows to the composed, public-safe response shapes
 * (08_API_Design.md §6.2 — "derived data is served, never computed by
 * the client"), mirroring identity/types/identity.types.ts's pattern.
 */

/** A Topic row annotated with its active-problem count (Phase 2 scope — see roadmap.schema.ts). */
export type TopicWithProblemCount = Topic & { problemCount: number };

export function toRoadmapResponse(roadmap: Roadmap): RoadmapResponse {
  return {
    id: roadmap.id,
    name: roadmap.name,
    description: roadmap.description
  };
}

export function toCurrentRoadmapResponse(
  roadmap: Roadmap,
  enrollment: RoadmapEnrollment
): CurrentRoadmapResponse {
  return {
    roadmap: toRoadmapResponse(roadmap),
    enrollment: {
      id: enrollment.id,
      enrolledAt: enrollment.enrolledAt.toISOString()
    }
  };
}

export function toTopicResponse(topic: TopicWithProblemCount): TopicResponse {
  return {
    id: topic.id,
    name: topic.name,
    position: topic.position,
    problemCount: topic.problemCount
  };
}

export function toProblemResponse(problem: Problem): ProblemResponse {
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    position: problem.position,
    externalUrl: problem.externalUrl
  };
}
