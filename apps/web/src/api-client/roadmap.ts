import type {
  CurrentRoadmapResponse,
  TopicsResponse,
  ProblemsResponse
} from "@dsa-raid/schemas";
import { apiFetch } from "./http";

/**
 * Roadmap Content resource group (08_API_Design.md §4, §7.2). Backs
 * the Phase 2 Roadmap/Home destination (07_UX_Principles.md §3.1).
 */

export function getCurrentRoadmap(token: string): Promise<CurrentRoadmapResponse> {
  return apiFetch<CurrentRoadmapResponse>("/roadmaps/current", token, {
    method: "GET"
  });
}

export function listTopics(token: string): Promise<TopicsResponse> {
  return apiFetch<TopicsResponse>("/roadmaps/current/topics", token, {
    method: "GET"
  });
}

export function listProblems(
  token: string,
  topicId: string
): Promise<ProblemsResponse> {
  return apiFetch<ProblemsResponse>(
    `/roadmaps/current/topics/${encodeURIComponent(topicId)}/problems`,
    token,
    { method: "GET" }
  );
}
