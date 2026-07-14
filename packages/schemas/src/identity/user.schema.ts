import { z } from "zod";

/**
 * Shapes for the Session/Identity resource group (08_API_Design.md §7.1).
 * Shared between apps/api's route handlers and apps/web's api-client,
 * per 09_Tech_Stack.md §6.3 — defined once here, never redefined
 * independently on either side.
 */

export const accountStatusSchema = z.enum(["active", "deleted", "suspended"]);

/**
 * The composed User view returned by /auth/session and /users/me.
 * Deliberately excludes authProviderRef (internal, never exposed to
 * the client — 06_System_Architecture.md §12 principle 4) and any
 * other user's private data.
 */
export const userResponseSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  status: accountStatusSchema,
  createdAt: z.string() // ISO 8601; see 08_API_Design.md §6.1's
  // note on unambiguous, time-zone-aware timestamps.
});
export type UserResponse = z.infer<typeof userResponseSchema>;

/**
 * POST /auth/session request body. displayName is optional — if the
 * identity provider already supplies a name and the client doesn't
 * send one, a sane default is used server-side (see
 * create-session.route.ts). No authProviderRef field exists here:
 * the acting identity is derived exclusively from the verified
 * bearer token, never from the request body (08_API_Design.md §5.1).
 */
export const createSessionRequestSchema = z
  .object({
    displayName: z.string().min(1).max(80).optional()
  })
  .strict();

export const createSessionResponseSchema = z.object({
  user: userResponseSchema,
  created: z.boolean() // true on first sign-in (new account provisioned)
});
export type CreateSessionResponse = z.infer<typeof createSessionResponseSchema>;

/**
 * PATCH /users/me request body (08_API_Design.md §7.1). F4
 * (07_UX_Principles.md §10) — fields kept to the minimum Phase 1
 * needs; profileVisibility etc. are added to a settings schema in
 * Phase 6.
 */
export const updateMeRequestSchema = z
  .object({
    displayName: z.string().min(1).max(80)
  })
  .strict();

/**
 * DELETE /users/me request body. Per 08_API_Design.md §7.1's design
 * note ("Requires explicit confirmation at the request level... per
 * 07_UX_Principles.md §4.7/F5") and F5's "confirmation weight scales
 * with actual consequence" — account deletion is irreversible and
 * cascading, so the literal string "DELETE" must be supplied, not
 * just a boolean, to make an accidental client bug (e.g. a stray
 * `confirm: true` default) far less likely to trigger it silently.
 */
export const deleteMeRequestSchema = z
  .object({
    confirm: z.literal("DELETE")
  })
  .strict();
