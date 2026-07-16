import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

/**
 * Integration test for the Identity module's endpoints
 * (08_API_Design.md §7.1), run against a real Postgres instance
 * (DATABASE_URL, per infra/docker-compose.yml locally / the Postgres
 * service in .github/workflows/ci.yml). Only the Clerk verification
 * boundary is mocked — everything else (Fastify routing, Prisma
 * writes, the signup transaction) runs for real, consistent with
 * 06_System_Architecture.md §6.1's "server as sole source of truth":
 * we want to prove the real transaction behaves correctly, not a
 * mocked approximation of it.
 */
vi.mock("../../gateway/auth/verify-token", () => ({
  verifyToken: vi.fn(async (token: string) => {
    if (token === "valid-token") return { externalId: "test-external-id" };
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

describe("Identity module (Phase 1)", () => {
  let app: ReturnType<typeof buildServer>;
  let deactivatedRoadmapIds: string[] = [];

  beforeAll(async () => {
    // Requires a Roadmap row to exist — mirrors prisma/seed/seed.ts,
    // written directly here so this test doesn't depend on seed
    // script execution order.
    await prisma.roadmap.upsert({
      where: { id: "test-roadmap-id" },
      update: {},
      create: { id: "test-roadmap-id", name: "Test Roadmap", active: "active" }
    });

    // Guard against test-isolation ambiguity: resolveDefaultRoadmapId
    // (roadmap-enrollment.repository.ts) picks the first *active*
    // Roadmap ordered by id. If this DB was already seeded (e.g. via
    // `pnpm exec prisma db seed`, per the README's documented setup
    // order) before this test ran, a second active Roadmap with a
    // random UUID id already exists and — since UUIDs sort below the
    // literal string "test-roadmap-id" — would be picked instead of
    // this test's own row, making the enrollment assertion below
    // flaky/wrong. Deactivate (never delete) any competing active
    // roadmap for the duration of this test; restore exactly what was
    // deactivated in afterAll, so no dev-seeded content or any
    // deliberately-deactivated roadmap's prior state is lost.
    const competing = await prisma.roadmap.findMany({
      where: { id: { not: "test-roadmap-id" }, active: "active" },
      select: { id: true }
    });
    deactivatedRoadmapIds = competing.map((r: { id: string }) => r.id);
    if (deactivatedRoadmapIds.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: deactivatedRoadmapIds } },
        data: { active: "inactive" }
      });
    }

    app = buildServer();
    await app.ready();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { authProviderRef: "test-external-id" } });
    await prisma.roadmap.deleteMany({ where: { id: "test-roadmap-id" } });
    if (deactivatedRoadmapIds.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: deactivatedRoadmapIds } },
        data: { active: "active" }
      });
    }
    await app.close();
    await prisma.$disconnect();
  });

  it("rejects requests with no valid token", async () => {
    const res = await app.inject({ method: "GET", url: "/users/me" });
    expect(res.statusCode).toBe(401);
  });

  it("POST /auth/session provisions a User + AccountSettings + default RoadmapEnrollment atomically on first call", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/session",
      headers: AUTH_HEADER,
      payload: { displayName: "Test User" }
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.created).toBe(true);
    expect(body.user.displayName).toBe("Test User");
    // authProviderRef must never appear in the response (06_System_Architecture.md §12 principle 4)
    expect(body.user.authProviderRef).toBeUndefined();

    const dbUser = await prisma.user.findUnique({
      where: { authProviderRef: "test-external-id" },
      include: { settings: true, enrollments: true }
    });
    expect(dbUser).not.toBeNull();
    expect(dbUser?.settings).not.toBeNull();
    expect(dbUser?.enrollments).toHaveLength(1);
    expect(dbUser?.enrollments[0]?.roadmapId).toBe("test-roadmap-id");
  });

  it("POST /auth/session is idempotent on subsequent calls (returns existing user, created=false)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/session",
      headers: AUTH_HEADER,
      payload: {}
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().created).toBe(false);

    const count = await prisma.user.count({
      where: { authProviderRef: "test-external-id" }
    });
    expect(count).toBe(1); // no duplicate row created
  });

  it("GET /users/me returns the provisioned user", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/users/me",
      headers: AUTH_HEADER
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().displayName).toBe("Test User");
  });

  it("PATCH /users/me updates displayName", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: "/users/me",
      headers: AUTH_HEADER,
      payload: { displayName: "Renamed User" }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().displayName).toBe("Renamed User");
  });

  it("DELETE /users/me rejects without the confirmation literal", async () => {
    const res = await app.inject({
      method: "DELETE",
      url: "/users/me",
      headers: AUTH_HEADER,
      payload: {}
    });
    expect(res.statusCode).toBe(400);
  });

  it("DELETE /users/me cascades — no orphaned AccountSettings or RoadmapEnrollment rows remain", async () => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { authProviderRef: "test-external-id" }
    });

    const res = await app.inject({
      method: "DELETE",
      url: "/users/me",
      headers: AUTH_HEADER,
      payload: { confirm: "DELETE" }
    });
    expect(res.statusCode).toBe(204);

    const [settings, enrollments, deletedUser] = await Promise.all([
      prisma.accountSettings.findUnique({ where: { userId: user.id } }),
      prisma.roadmapEnrollment.findMany({ where: { userId: user.id } }),
      prisma.user.findUnique({ where: { id: user.id } })
    ]);
    expect(settings).toBeNull();
    expect(enrollments).toHaveLength(0);
    expect(deletedUser).toBeNull();
  });

  it("GET /users/me after deletion returns 404, not a stale/cached user", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/users/me",
      headers: AUTH_HEADER
    });
    expect(res.statusCode).toBe(404);
  });
});
