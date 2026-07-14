# DSA Raid

Monorepo for DSA Raid. See `docs/00_Vision.md` through `docs/12_Decisions.md`
for the full, finalized specification. This code implements that spec —
it does not redefine it.

## Structure
- `apps/web` — React + Vite frontend
- `apps/api` — Fastify backend (modular monolith, see `docs/06_System_Architecture.md §4.2`)
- `packages/schemas` — shared Zod schemas + inferred types
- `packages/config` — shared lint/tsconfig
- `packages/ui` — shared component primitives
- `prisma/` — database schema and migrations
- `docs/` — the 13-document specification series (copy into place; see repo owner)

## Local development
1. `pnpm install`
2. `docker compose -f infra/docker-compose.yml up -d` (Postgres + Redis)
3. Create a free Clerk application at https://clerk.com, then:
   - `cp apps/api/.env.example apps/api/.env` and set `CLERK_SECRET_KEY`
   - `cp apps/web/.env.example apps/web/.env` and set `VITE_CLERK_PUBLISHABLE_KEY`
4. `pnpm --filter @dsa-raid/api exec prisma migrate dev --schema=../../prisma/schema/schema.prisma`
5. `pnpm exec prisma db seed` (seeds one placeholder `Roadmap` row — required before signup can succeed, since `RoadmapEnrollment` has a `Roadmap` foreign key; see `prisma/seed/seed.ts`)
6. `pnpm dev`
7. Verify: sign in via the web app, then hit `GET /health/authenticated` with the
   Clerk session token as a Bearer header — should return your Clerk `externalId`.
8. Phase 1: call `POST /auth/session` (same Bearer header, empty body) — should
   return `{ "user": {...}, "created": true }` on first call. See
   `docs/11_Implementation_Roadmap.md` Phase 1 for the full identity/onboarding
   endpoint set (`/auth/session`, `/users/me`).

Authentication is Clerk (see `12_Decisions.md` ADR-016), isolated entirely
behind `apps/api/src/gateway/auth/`. No other module or frontend feature
imports Clerk directly except `apps/web/src/main.tsx`'s `ClerkProvider` —
swapping providers later touches only these two integration points.
