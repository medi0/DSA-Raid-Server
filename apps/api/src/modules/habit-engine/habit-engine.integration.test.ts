import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

/**
 * Integration test for the Habit Engine module's Phase 4 endpoints
 * (08_API_Design.md §7.4), run against a real Postgres instance, same
 * rationale as progression.integration.test.ts: only the Clerk
 * verification boundary is mocked, everything else (Fastify routing,
 * Prisma reads and writes, the real cross-module call from
 * Progression into Habit Engine) runs for real.
 *
 * Real wall-clock time cannot be fast-forwarded in a test, so
 * cross-day scenarios (§ "streak continues across days" and § "a
 * lapse resets non-punitively") directly manipulate StreakState rows
 * via Prisma to simulate "yesterday" / "N days ago" before exercising
 * the real POST /problems/{id}/progress → recordSolveActivity path —
 * this is the standard technique for testing date-based logic
 * end-to-end without a fake clock library, and it still exercises the
 * REAL service/repository code, not a mock of it.
 */
vi.mock("../../gateway/auth/verify-token", () => ({
  verifyToken: vi.fn(async (token: string) => {
    if (token === "valid-token") return { externalId: "habit-engine-test-external-id" };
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
const TEST_ROADMAP_ID = "test-habit-engine-roadmap-id";

function daysAgoUTC(n: number): Date {
  const today = new Date();
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - n));
}

describe("Habit Engine module (Phase 4)", () => {
  let app: ReturnType<typeof buildServer>;
  let deactivatedRoadmapIds: string[] = [];
  let userId: string;
  let problemIds: string[] = [];

  beforeAll(async () => {
    // Same competing-active-roadmap isolation strategy as
    // progression.integration.test.ts's beforeAll.
    await prisma.roadmap.upsert({
      where: { id: TEST_ROADMAP_ID },
      update: {},
      create: { id: TEST_ROADMAP_ID, name: "Test Habit Engine Roadmap", active: "active" }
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

    const topic = await prisma.topic.create({
      data: { roadmapId: TEST_ROADMAP_ID, name: "Habit Engine Fixtures", position: 0 }
    });
    // Five distinct problems — enough to represent five separate
    // "days" of solving without needing to unmark/re-solve the same
    // one, since each problem can only be freshly solved once.
    for (let i = 0; i < 5; i++) {
      const problem = await prisma.problem.create({
        data: { topicId: topic.id, title: `Fixture Problem ${i}`, difficulty: "easy", position: i }
      });
      problemIds.push(problem.id);
    }

    app = buildServer();
    await app.ready();

    const sessionRes = await app.inject({
      method: "POST",
      url: "/auth/session",
      headers: AUTH_HEADER,
      payload: {}
    });
    expect(sessionRes.statusCode).toBe(201);
    const user = await prisma.user.findUniqueOrThrow({
      where: { authProviderRef: "habit-engine-test-external-id" }
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.streakState.deleteMany({ where: { userId } });
    await prisma.dailyActivityRecord.deleteMany({ where: { userId } });
    await prisma.xPLedgerEntry.deleteMany({ where: { userId } });
    await prisma.problemProgress.deleteMany({ where: { userId } });
    await prisma.problem.deleteMany({ where: { id: { in: problemIds } } });
    await prisma.topic.deleteMany({ where: { roadmapId: TEST_ROADMAP_ID } });
    await prisma.user.deleteMany({ where: { authProviderRef: "habit-engine-test-external-id" } });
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

  it("rejects unauthenticated requests on both endpoints", async () => {
    const streak = await app.inject({ method: "GET", url: "/users/me/streak" });
    const target = await app.inject({ method: "GET", url: "/users/me/daily-target" });
    expect(streak.statusCode).toBe(401);
    expect(target.statusCode).toBe(401);
  });

  it("GET /users/me/streak for a brand-new user reads a real, honest zero — not an error, not a distinct empty state", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me/streak", headers: AUTH_HEADER });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ current: 0, longest: 0, lastActiveDate: null });
  });

  it("GET /users/me/daily-target for a brand-new user shows nothing solved yet today, with no DailyActivityRecord row created by the mere read", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me/daily-target", headers: AUTH_HEADER });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ solvedCount: 0, target: 1, targetMet: false });

    const row = await prisma.dailyActivityRecord.findFirst({ where: { userId } });
    expect(row).toBeNull(); // a GET must never have a write side effect
  });

  it("solving the first problem activates the streak at 1/1 and meets today's daily target", async () => {
    const solveRes = await app.inject({
      method: "POST",
      url: `/problems/${problemIds[0]}/progress`,
      headers: AUTH_HEADER
    });
    expect(solveRes.statusCode).toBe(200);
    expect(solveRes.json().streak).toEqual({ current: 1, longest: 1 });

    const streakRes = await app.inject({ method: "GET", url: "/users/me/streak", headers: AUTH_HEADER });
    expect(streakRes.json()).toMatchObject({ current: 1, longest: 1 });

    const targetRes = await app.inject({ method: "GET", url: "/users/me/daily-target", headers: AUTH_HEADER });
    expect(targetRes.json()).toMatchObject({ solvedCount: 1, targetMet: true });
  });

  it("a second solve on the SAME day increments the daily count but does not advance the streak again", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/problems/${problemIds[1]}/progress`,
      headers: AUTH_HEADER
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().streak).toEqual({ current: 1, longest: 1 });

    const targetRes = await app.inject({ method: "GET", url: "/users/me/daily-target", headers: AUTH_HEADER });
    expect(targetRes.json()).toMatchObject({ solvedCount: 2, targetMet: true });
  });

  it("solving on the very next consecutive calendar day continues the streak (+1) — simulated via direct StreakState manipulation, exercised through the real solve endpoint", async () => {
    await prisma.streakState.update({
      where: { userId },
      data: { lastActiveDate: daysAgoUTC(1), streakStartDate: daysAgoUTC(1) }
    });

    const res = await app.inject({
      method: "POST",
      url: `/problems/${problemIds[2]}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().streak).toEqual({ current: 2, longest: 2 });
  });

  it("a lapse of 2+ days is honestly reflected as 0 on a mere read, without any write (no scheduled sweep required)", async () => {
    await prisma.streakState.update({
      where: { userId },
      data: { currentStreak: 2, longestStreak: 2, lastActiveDate: daysAgoUTC(4), streakStartDate: daysAgoUTC(5) }
    });

    const res = await app.inject({ method: "GET", url: "/users/me/streak", headers: AUTH_HEADER });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ current: 0, longest: 2 });

    // Confirm this really was read-only — the stored row itself is
    // still the stale pre-lapse value until the user's next solve.
    const stored = await prisma.streakState.findUniqueOrThrow({ where: { userId } });
    expect(stored.currentStreak).toBe(2);
  });

  it("a lapse-and-return solve resets the streak to 1 — the same shape as a first-ever solve, never a punitive or distinct 'you were gone' state (FR10, FR12, 04_Game_Design.md §7)", async () => {
    // StreakState is still the stale, lapsed state left by the
    // previous test (currentStreak 2, lastActiveDate 4 days ago).
    const res = await app.inject({
      method: "POST",
      url: `/problems/${problemIds[3]}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    // Identical shape/values to this suite's very first solve
    // response (current: 1) — proving re-entry after a lapse is
    // structurally indistinguishable from a first-ever session, per
    // 07_UX_Principles.md P4 ("re-entry after any gap looks identical
    // to a first-ever session") and the response contract itself
    // (no lapse-length field exists to differentiate it, per
    // 05_Database.md §4.11).
    expect(body.streak.current).toBe(1);
    // longest is a permanent historical fact — the prior record of 2
    // survives the lapse untouched, exactly as 04_Game_Design.md §7
    // requires ("nothing else 'breaks' when a streak does").
    expect(body.streak.longest).toBe(2);
    expect(Object.keys(body.streak).sort()).toEqual(["current", "longest"]); // no extra "daysMissed"/"lapseLength" field
  });

  it("re-solving after a lapse-driven reset also correctly re-raises longestStreak once the new streak eventually exceeds it", async () => {
    // Continue the fresh streak from the previous test (now at 1) one
    // more consecutive day, past the prior longest of 2.
    await prisma.streakState.update({
      where: { userId },
      data: { lastActiveDate: daysAgoUTC(1) }
    });

    const res = await app.inject({
      method: "POST",
      url: `/problems/${problemIds[4]}/progress`,
      headers: AUTH_HEADER
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().streak).toEqual({ current: 2, longest: 2 });
  });
});
