import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

/**
 * Integration test for the Progression module's Phase 3 endpoints
 * (08_API_Design.md §7.3), run against a real Postgres instance, same
 * rationale as identity.integration.test.ts and
 * roadmap-content.integration.test.ts: only the Clerk verification
 * boundary is mocked, everything else (Fastify routing, Prisma reads
 * and writes, the transaction in solve-problem.service.ts) runs for
 * real.
 */
vi.mock("../../gateway/auth/verify-token", () => ({
  verifyToken: vi.fn(async (token: string) => {
    if (token === "valid-token") return { externalId: "progression-test-external-id" };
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
const TEST_ROADMAP_ID = "test-progression-roadmap-id";
const OTHER_ROADMAP_ID = "test-progression-other-roadmap-id";

describe("Progression module (Phase 3)", () => {
  let app: ReturnType<typeof buildServer>;
  let deactivatedRoadmapIds: string[] = [];
  let easyProblemId: string;
  let mediumProblemId: string;
  let otherRoadmapProblemId: string;

  beforeAll(async () => {
    // Same competing-active-roadmap isolation strategy as
    // roadmap-content.integration.test.ts's beforeAll — necessary
    // because POST /auth/session enrolls into whichever Roadmap
    // resolveDefaultRoadmapId picks, and this test's assertions
    // assume it's TEST_ROADMAP_ID specifically. OTHER_ROADMAP_ID is
    // deliberately also `active` — it must NOT be the one picked as
    // default, but it must exist and be real, since it's used to
    // prove the 422 "problem outside your enrollment" path
    // (08_API_Design.md §9.2's own worked example for this endpoint).
    await prisma.roadmap.upsert({
      where: { id: TEST_ROADMAP_ID },
      update: {},
      create: { id: TEST_ROADMAP_ID, name: "Test Progression Roadmap", active: "active" }
    });
    await prisma.roadmap.upsert({
      where: { id: OTHER_ROADMAP_ID },
      update: {},
      create: { id: OTHER_ROADMAP_ID, name: "Other Roadmap", active: "inactive" }
    });

    const competing = await prisma.roadmap.findMany({
      where: { id: { notIn: [TEST_ROADMAP_ID, OTHER_ROADMAP_ID] }, active: "active" },
      select: { id: true }
    });
    deactivatedRoadmapIds = competing.map((r: { id: string }) => r.id);
    if (deactivatedRoadmapIds.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: deactivatedRoadmapIds } },
        data: { active: "inactive" }
      });
    }

    const topic = await prisma.topic.create({
      data: { roadmapId: TEST_ROADMAP_ID, name: "Arrays", position: 0 }
    });
    const easy = await prisma.problem.create({
      data: { topicId: topic.id, title: "Two Sum", difficulty: "easy", position: 0 }
    });
    const medium = await prisma.problem.create({
      data: { topicId: topic.id, title: "3Sum", difficulty: "medium", position: 1 }
    });
    easyProblemId = easy.id;
    mediumProblemId = medium.id;

    const otherTopic = await prisma.topic.create({
      data: { roadmapId: OTHER_ROADMAP_ID, name: "Graphs", position: 0 }
    });
    const otherProblem = await prisma.problem.create({
      data: { topicId: otherTopic.id, title: "Clone Graph", difficulty: "hard", position: 0 }
    });
    otherRoadmapProblemId = otherProblem.id;

    app = buildServer();
    await app.ready();

    const sessionRes = await app.inject({
      method: "POST",
      url: "/auth/session",
      headers: AUTH_HEADER,
      payload: {}
    });
    expect(sessionRes.statusCode).toBe(201);
  });

  afterAll(async () => {
    // Phase 4: explicit cleanup for the tables Habit Engine now writes
    // to, matching this file's existing convention of listing every
    // entity explicitly (even though StreakState/DailyActivityRecord
    // both cascade-delete with their User row per 05_Database.md §7
    // principle 7 — explicit deletion here is defensive parity with
    // the pattern already established below, not a correction of a
    // gap).
    await prisma.streakState.deleteMany({ where: { user: { authProviderRef: "progression-test-external-id" } } });
    await prisma.dailyActivityRecord.deleteMany({ where: { user: { authProviderRef: "progression-test-external-id" } } });
    await prisma.xPLedgerEntry.deleteMany({ where: { user: { authProviderRef: "progression-test-external-id" } } });
    await prisma.problemProgress.deleteMany({ where: { user: { authProviderRef: "progression-test-external-id" } } });
    await prisma.problem.deleteMany({ where: { id: { in: [easyProblemId, mediumProblemId, otherRoadmapProblemId] } } });
    await prisma.topic.deleteMany({ where: { roadmapId: { in: [TEST_ROADMAP_ID, OTHER_ROADMAP_ID] } } });
    await prisma.user.deleteMany({ where: { authProviderRef: "progression-test-external-id" } });
    await prisma.roadmap.deleteMany({ where: { id: { in: [TEST_ROADMAP_ID, OTHER_ROADMAP_ID] } } });
    if (deactivatedRoadmapIds.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: deactivatedRoadmapIds } },
        data: { active: "active" }
      });
    }
    await app.close();
    await prisma.$disconnect();
  });

  it("rejects unauthenticated requests on every core-loop endpoint", async () => {
    const solve = await app.inject({ method: "POST", url: `/problems/${easyProblemId}/progress` });
    const unmark = await app.inject({ method: "DELETE", url: `/problems/${easyProblemId}/progress` });
    const level = await app.inject({ method: "GET", url: "/users/me/level" });
    expect(solve.statusCode).toBe(401);
    expect(unmark.statusCode).toBe(401);
    expect(level.statusCode).toBe(401);
  });

  it("GET /users/me/level starts a brand-new user at totalXp 0, level 1", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me/level", headers: AUTH_HEADER });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ totalXp: 0, level: 1 });
  });

  it("POST /problems/{id}/progress solves an easy problem, granting XP and updating level", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/problems/${easyProblemId}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.problemId).toBe(easyProblemId);
    expect(body.status).toBe("solved");
    expect(body.xpGranted).toBe(10);
    expect(body.totalXp).toBe(10);
    expect(body.level).toBe(1);
    // PHASE 4 UPDATE (was `expect(body.streak).toBeUndefined()` in
    // Phase 3 — see the Phase 4 note on this exact assertion in
    // mark-solved.schema.ts): Habit Engine now exists and this is
    // this test user's first-ever solve, so it's also their first
    // qualifying day against the fixed daily target (04_Game_Design.md
    // §9) — the streak activates at 1/1, exactly as a first-ever
    // session should (04_Game_Design.md §7: "day 1 back exactly as it
    // treats a first-ever session").
    expect(body.streak).toEqual({ current: 1, longest: 1 });
    // achievementsUnlocked is still genuinely absent — Achievements
    // (Phase 5) does not exist yet; this half of the original
    // assertion is unchanged.
    expect(body.achievementsUnlocked).toBeUndefined();
  });

  it("is idempotent: repeating the same solve grants zero additional XP (08_API_Design.md §11.1)", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/problems/${easyProblemId}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe("solved");
    expect(body.xpGranted).toBe(0);
    expect(body.totalXp).toBe(10); // unchanged — no duplicate XPLedgerEntry
    // Same calendar day, target already met — the streak must NOT
    // advance a second time for a repeat/idempotent call.
    expect(body.streak).toEqual({ current: 1, longest: 1 });

    const entryCount = await prisma.xPLedgerEntry.count({
      where: { problemProgress: { problemId: easyProblemId } }
    });
    expect(entryCount).toBe(1);
  });

  it("solving a second, harder problem adds to the running total and can raise the level", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/problems/${mediumProblemId}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.xpGranted).toBe(20);
    expect(body.totalXp).toBe(30); // 10 (easy) + 20 (medium)
    expect(body.level).toBe(2);
    // Still the same calendar day as the first two assertions above —
    // a second and third qualifying solve on one day never advances
    // the streak further than the one day it represents.
    expect(body.streak).toEqual({ current: 1, longest: 1 });
  });

  it("DELETE /problems/{id}/progress reverses XP and flips status to unsolved (FR4)", async () => {
    const res = await app.inject({
      method: "DELETE",
      url: `/problems/${mediumProblemId}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe("unsolved");
    expect(body.totalXp).toBe(10); // back to just the easy problem's XP
    // Non-punitive guarantee, proven end-to-end (04_Game_Design.md
    // §6-7, 06_System_Architecture.md §8.1): unmarking a problem
    // solved earlier today must NOT reverse the streak that solve
    // already earned.
    expect(body.streak).toEqual({ current: 1, longest: 1 });

    const reversedEntry = await prisma.xPLedgerEntry.findFirst({
      where: { problemProgress: { problemId: mediumProblemId } }
    });
    expect(reversedEntry?.state).toBe("reversed");
  });

  it("is idempotent: unmarking an already-unsolved problem is a no-op (08_API_Design.md §11.2)", async () => {
    const res = await app.inject({
      method: "DELETE",
      url: `/problems/${mediumProblemId}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "unsolved", xpGranted: 0, totalXp: 10 });
  });

  it("re-solving the same problem after an unmark grants XP again, reusing the same ledger row (schema's 1:1 constraint)", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/problems/${mediumProblemId}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "solved", xpGranted: 20, totalXp: 30 });

    const entryCount = await prisma.xPLedgerEntry.count({
      where: { problemProgress: { problemId: mediumProblemId } }
    });
    expect(entryCount).toBe(1); // updated in place, not a second row
  });

  it("returns 404 for a problem id that doesn't exist", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/problems/00000000-0000-0000-0000-000000000000/progress",
      headers: AUTH_HEADER
    });
    expect(res.statusCode).toBe(404);
  });

  it("returns 422 for a problem that exists but isn't part of the user's current roadmap enrollment (05_Database.md §10)", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/problems/${otherRoadmapProblemId}/progress`,
      headers: AUTH_HEADER
    });
    expect(res.statusCode).toBe(422);
  });

  it("GET /users/me/level reflects the final running total", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me/level", headers: AUTH_HEADER });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ totalXp: 30, level: 2 });
  });
});
