import { describe, it, expect, vi } from "vitest";
import Fastify from "fastify";

/**
 * Regression test for a verified, previously-shipped bug: registerAuth
 * was a plain async function, so Fastify's default plugin encapsulation
 * scoped its onRequest hook to registerAuth's own child context only.
 * Every sibling-registered route (app.get(...), app.register(...)
 * called directly on the root instance — the exact pattern server.ts
 * uses for /health/authenticated and every module's routes) never saw
 * request.verifiedIdentity, even with a fully valid token. Fixed by
 * wrapping registerAuth with fastify-plugin (see plugin.ts).
 *
 * This test builds a minimal Fastify app using server.ts's real
 * registration pattern (app.register(registerAuth) followed by a
 * sibling app.register(...) for routes) and asserts a valid token
 * actually reaches a sibling route's request.verifiedIdentity.
 */
vi.mock("./verify-token", () => ({
  verifyToken: vi.fn(async (token: string) => {
    if (token === "valid-token") return { externalId: "test-external-id" };
    throw Object.assign(new Error("Invalid token"), {
      statusCode: 401,
      code: "UNAUTHENTICATED"
    });
  }),
  InvalidTokenError: class InvalidTokenError extends Error {
    statusCode = 401;
    code = "UNAUTHENTICATED";
  }
}));

import { registerAuth } from "./plugin";

describe("registerAuth (fastify-plugin encapsulation)", () => {
  it("attaches verifiedIdentity on a sibling-registered route, not just its own plugin context", async () => {
    const app = Fastify();
    app.register(registerAuth); // exact server.ts pattern

    // Sibling registration, exactly like server.ts's
    // app.get("/health/authenticated", ...) / app.register(identityRoutes)
    app.get("/sibling-route", async (request) => {
      return { verifiedIdentity: request.verifiedIdentity ?? null };
    });

    await app.ready();

    const res = await app.inject({
      method: "GET",
      url: "/sibling-route",
      headers: { authorization: "Bearer valid-token" }
    });

    expect(res.json()).toEqual({
      verifiedIdentity: { externalId: "test-external-id" }
    });
  });

  it("leaves verifiedIdentity unset on a sibling route with no Authorization header", async () => {
    const app = Fastify();
    app.register(registerAuth);
    app.get("/sibling-route", async (request) => ({
      verifiedIdentity: request.verifiedIdentity ?? null
    }));

    await app.ready();

    const res = await app.inject({ method: "GET", url: "/sibling-route" });
    expect(res.json()).toEqual({ verifiedIdentity: null });
  });
});
