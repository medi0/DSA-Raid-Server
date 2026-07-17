import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

/**
 * Integration test for the Roadmap Content module's Phase 2 endpoints
 * (08_API_Design.md §7.2), run against a real Postgres instance, per
 * the same rationale as identity.integration.test.ts: only the Clerk
 * verification boundary is mocked, everything else (Fastify routing,
 * Prisma reads, the enrollment/topic/problem relationships) runs for
 * real.
 */
vi.mock("../../gateway/auth/verify-token", () => ({
  verifyToken: vi.fn(async (token: string) => {
    if (token === "valid-token") return { externalId: "roadmap-test-external-id" };
    throw Object.assign(new Error("Invalid or expired token"), {
      statusCode: 401,
      code: "UNAUTHENTICATED"
    });
  }),
  InvalidTokenError: class InvalidTokenError extends Error {
    statusCode = 401;
    code = "UNAUTHENTICATED";
  }
}));

import { buildServer } from "../../server";
import { prisma } from "../../db/prisma-client";

const AUTH_HEADER = { Authorization: "Bearer valid-token" };
const TEST_ROADMAP_ID = "test-roadmap-content-roadmap-id";

describe("Roadmap Content module (Phase 2)", () => {
  let app: ReturnType<typeof buildServer>;
  let deactivatedRoadmapIds: string[] = [];
  let topicAId: string;
  let topicBId: string;

  beforeAll(async () => {
    // Same competing-active-roadmap isolation strategy as
    // identity.integration.test.ts's beforeAll — see that file for
    // the full rationale. Necessary here too: POST /auth/session
    // enrolls into whichever Roadmap resolveDefaultRoadmapId picks,
    // and every assertion below assumes it's this test's own roadmap.
    await prisma.roadmap.upsert({
      where: { id: TEST_ROADMAP_ID },
      update: {},
      create: { id: TEST_ROADMAP_ID, name: "Test Roadmap Content Roadmap", active: "active" }
    });

    const competing = await prisma.roadmap.findMany({
      where: { id: { not: TEST_ROADMAP_ID }, active: "active" },
      select: { id: true }
    });
    deactivatedRoadmapIds = competing.map((r: { id: string }) => r.id);
    if (deactivatedRoadmapIds.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: deactivatedRoadmapIds } },
        data: { active: "inactive" }
      });
    }

    const topicA = await prisma.topic.create({
      data: { roadmapId: TEST_ROADMAP_ID, name: "Arrays", position: 0 }
    });
    const topicB = await prisma.topic.create({
      data: { roadmapId: TEST_ROADMAP_ID, name: "Linked List", position: 1 }
    });
    topicAId = topicA.id;
    topicBId = topicB.id;

    await prisma.problem.createMany({
      data: [
        { topicId: topicAId, title: "Easy Problem", difficulty: "easy", position: 0 },
        { topicId: topicAId, title: "Medium Problem", difficulty: "medium", position: 1 },
        {
          topicId: topicAId,
          title: "Deactivated Problem",
          difficulty: "hard",
          position: 2,
          active: false
        }
      ]
    });
    // topicB deliberately left with zero problems, to assert
    // problemCount: 0 rather than an omitted field.

    app = buildServer();
    await app.ready();

    // Provisions the test user (and its default enrollment into
    // whichever roadmap is currently the sole active one — this
    // test's TEST_ROADMAP_ID, per the isolation above).
    const sessionRes = await app.inject({
      method: "POST",
      url: "/auth/session",
      headers: AUTH_HEADER,
      payload: {}
    });
    expect(sessionRes.statusCode).toBe(201);
  });

  afterAll(async () => {
    await prisma.problem.deleteMany({ where: { topicId: { in: [topicAId, topicBId] } } });
    await prisma.topic.deleteMany({ where: { roadmapId: TEST_ROADMAP_ID } });
    await prisma.user.deleteMany({ where: { authProviderRef: "roadmap-test-external-id" } });
    await prisma.roadmap.deleteMany({ where: { id: TEST_ROADMAP_ID } });
    if (deactivatedRoadmapIds.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: deactivatedRoadmapIds } },
        data: { active: "active" }
      });
    }
    await app.close();
    await prisma.$disconnect();
  });

  it("rejects unauthenticated requests", async () => {
    const res = await app.inject({ method: "GET", url: "/roadmaps/current" });
    expect(res.statusCode).toBe(401);
  });

  it("GET /roadmaps/current returns the user's active enrollment and roadmap", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/roadmaps/current",
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
    const body = res.json();
    expect(body.roadmap.id).toBe(TEST_ROADMAP_ID);
    expect(body.roadmap.name).toBe("Test Roadmap Content Roadmap");
    expect(body.enrollment.id).toBeTruthy();
  });

  it("GET /roadmaps/current/topics lists topics in position order, each with an active-problem count", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/roadmaps/current/topics",
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.items).toHaveLength(2);
    expect(body.items[0]).toMatchObject({ id: topicAId, name: "Arrays", problemCount: 2 });
    expect(body.items[1]).toMatchObject({ id: topicBId, name: "Linked List", problemCount: 0 });
    expect(body.hasMore).toBe(false);
    expect(body.nextCursor).toBeNull();
  });

  it("GET .../topics/{topicId}/problems excludes deactivated problems and returns no ProblemProgress-derived status field (Phase 2 scope)", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/roadmaps/current/topics/${topicAId}/problems`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.items).toHaveLength(2); // "Deactivated Problem" excluded
    expect(body.items.map((p: { title: string }) => p.title)).toEqual([
      "Easy Problem",
      "Medium Problem"
    ]);
    for (const item of body.items) {
      expect(item.status).toBeUndefined();
    }
  });

  it("GET .../topics/{topicId}/problems returns 404 for a topic outside the user's current roadmap", async () => {
    const otherRoadmap = await prisma.roadmap.create({
      data: { name: "Other Roadmap", active: "inactive" }
    });
    const otherTopic = await prisma.topic.create({
      data: { roadmapId: otherRoadmap.id, name: "Other Topic", position: 0 }
    });

    const res = await app.inject({
      method: "GET",
      url: `/roadmaps/current/topics/${otherTopic.id}/problems`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(404);

    await prisma.topic.deleteMany({ where: { roadmapId: otherRoadmap.id } });
    await prisma.roadmap.delete({ where: { id: otherRoadmap.id } });
  });

  it("paginates topics with limit + cursor", async () => {
    const firstPage = await app.inject({
      method: "GET",
      url: "/roadmaps/current/topics?limit=1",
      headers: AUTH_HEADER
    });
    expect(firstPage.statusCode).toBe(200);
    const firstBody = firstPage.json();
    expect(firstBody.items).toHaveLength(1);
    expect(firstBody.items[0].id).toBe(topicAId);
    expect(firstBody.hasMore).toBe(true);
    expect(firstBody.nextCursor).toBe(topicAId);

    const secondPage = await app.inject({
      method: "GET",
      url: `/roadmaps/current/topics?limit=1&cursor=${firstBody.nextCursor}`,
      headers: AUTH_HEADER
    });
    expect(secondPage.statusCode).toBe(200);
    const secondBody = secondPage.json();
    expect(secondBody.items).toHaveLength(1);
    expect(secondBody.items[0].id).toBe(topicBId);
    expect(secondBody.hasMore).toBe(false);
  });
});
