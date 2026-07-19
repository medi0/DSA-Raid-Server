import Fastify from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import { logger } from "./shared/logger";
import { errorHandler } from "./gateway/error-handler";
import { registerAuth } from "./gateway/auth/plugin";
import { requireAuthenticatedIdentity } from "./gateway/request-context";
import { identityRoutes } from "./modules/identity";
import { roadmapContentRoutes } from "./modules/roadmap-content";
import { progressionRoutes } from "./modules/progression";
import { habitEngineRoutes } from "./modules/habit-engine";

/**
 * Fastify bootstrap: plugin wiring and module registration
 * (10_Project_Structure.md §5.1).
 *
 * Module route registration is added incrementally per
 * 11_Implementation_Roadmap.md — Phase 1 registers the Identity
 * module's routes here; Phase 2 adds Roadmap Content; etc.
 * No module is registered before its phase begins.
 */
export function buildServer() {
  const app = Fastify({ logger });

  app.register(helmet);
  app.register(cors, {
    origin: process.env.WEB_ORIGIN?.split(",") ?? []
  });

  // Verifies Clerk tokens on every request (ADR-016). Registered
  // before module routes so verified identity is always available
  // by the time a module's route handler runs — never trusted from
  // a client-supplied field, per 06_System_Architecture.md §7.1.
  app.register(registerAuth);

  app.setErrorHandler(errorHandler);

  app.get("/health", async () => ({ status: "ok" }));

  // Smoke-test route proving Phase 0's exit criterion end-to-end: a
  // valid Clerk token resolves to a verified identity. Removed once
  // Phase 1's /users/me route supersedes it.
  app.get("/health/authenticated", async (request) => {
    const identity = requireAuthenticatedIdentity(request);
    return { status: "ok", externalId: identity.externalId };
  });

  // --- Module registration (populated per roadmap phase) ---
  // Phase 1: Identity module. No { prefix } option is used — Identity
  // owns two distinct path spaces (/auth/session and /users/me), and
  // each route file already declares its own full path
  // (08_API_Design.md §7.1), so a shared prefix would be wrong here.
  app.register(identityRoutes);
  // Phase 2: Roadmap Content module. Also no { prefix } — its three
  // routes span two path shapes (/roadmaps/current and
  // /roadmaps/current/topics/...), each declared in full already
  // (08_API_Design.md §7.2), matching Identity's established pattern
  // above.
  app.register(roadmapContentRoutes);
  // Phase 3: Progression module. No { prefix } — its three routes
  // (/problems/{problemId}/progress POST+DELETE, /users/me/level GET)
  // each declare their own full path (08_API_Design.md §7.3), matching
  // Identity's and Roadmap Content's established pattern above.
  app.register(progressionRoutes);
  // Phase 4: Habit Engine module. No { prefix } — its two routes
  // (/users/me/streak, /users/me/daily-target GET) each declare their
  // own full path (08_API_Design.md §7.4), matching every prior
  // module's established pattern above. No write endpoint is
  // registered here — Habit Engine's writes happen only as a side
  // effect of Progression's solve event (06_System_Architecture.md
  // §4.2's write-isolation rule), never via a directly client-callable
  // route.
  app.register(habitEngineRoutes);
  // Phase 5: achievements routes
  // Phase 6: profile routes
  // Phase 7: social routes

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  const port = Number(process.env.PORT ?? 4000);
  app.listen({ port, host: "0.0.0.0" }).then(() => {
    logger.info(`API listening on :${port}`);
  });
}
