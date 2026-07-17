/**
 * HTTP-level caching for Roadmap Content's read routes
 * (06_System_Architecture.md §9.1, 08_API_Design.md §6.3: "Cacheable
 * by the client: read-only, low-churn responses — roadmap content...
 * consistent with 06_System_Architecture.md §9.1's treatment of these
 * as effectively static per release").
 *
 * PHASE 2 SCOPE DECISION: this is a client/CDN-cacheable
 * `Cache-Control` header, not a server-side Redis cache. A Redis
 * client is not introduced in this phase — 09_Tech_Stack.md §6.8
 * explicitly sanctions deferring cache-layer *activation*: "this
 * cache layer may not be strictly necessary at launch... introducing
 * the cache layer later, once real load justifies it, is a pure
 * infrastructure addition with no application-logic rework required."
 * Phase 0 already provisions Redis in infra/docker-compose.yml and
 * apps/api/.env.example for later use (Phase 7's job queue at the
 * latest), but no `apps/api` code depends on it existing yet — adding
 * a Redis dependency here, un-exercisable without a live Redis
 * instance, would be a real, unverified new runtime dependency for a
 * static, ~15-row seeded dataset. HTTP caching satisfies this phase's
 * "roadmap view is fast and cache-backed" exit criterion without that
 * risk, and does not preclude adding a server-side cache later per
 * the Tech Stack doc's own sanctioned path.
 *
 * 300s (5 minutes) is a conservative starting value, not a tuned
 * production constant — real tuning is an implementation-phase
 * decision once traffic data exists (see this file's entry in
 * 13_Backlog.md).
 */
export const ROADMAP_CONTENT_CACHE_CONTROL = "public, max-age=300";
