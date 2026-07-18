import { defineConfig } from "vitest/config";

/**
 * REGRESSION FIX (Phase 2 stabilization).
 *
 * identity.integration.test.ts and roadmap-content.integration.test.ts
 * each implement the same test-isolation strategy: upsert their own
 * Roadmap as `active`, then find-and-deactivate every *other* active
 * Roadmap for the test's duration, restoring it in afterAll — needed
 * because resolveDefaultRoadmapId (roadmap-enrollment.repository.ts)
 * auto-enrolls new users into the first active Roadmap, and each test
 * needs that to deterministically be its own seeded data.
 *
 * That strategy is only safe with a single such file. With no
 * vitest.config.* previously present, Vitest's documented default
 * (`fileParallelism: true` — "should all test files run in parallel")
 * let both files' beforeAll hooks interleave against the one real
 * Postgres database (DATABASE_URL is shared across every test file,
 * per infra/docker-compose.yml / .github/workflows/ci.yml — there is
 * no per-file database). Each file's "deactivate every other active
 * roadmap" step could target the other file's just-activated row,
 * transiently leaving zero Roadmap rows active — which
 * resolveDefaultRoadmapId correctly (and honestly) rejects with a 404
 * NotFoundError, since "no active roadmap to enroll into" is a real
 * error condition it must not paper over. That 404 is what surfaced
 * as POST /auth/session returning 404 instead of 201.
 *
 * `fileParallelism: false` serializes test FILES (tests within a file
 * still run in their normal order) — the minimal fix for two files
 * sharing one mutable external resource with no other coordination
 * mechanism between them. No test logic or production code changes.
 */
export default defineConfig({
  test: {
    fileParallelism: false
  }
});
