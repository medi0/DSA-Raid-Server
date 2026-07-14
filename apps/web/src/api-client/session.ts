import type { CreateSessionResponse, UserResponse } from "@dsa-raid/schemas";

/**
 * Session/Identity resource group (08_API_Design.md §4, §7.1).
 * Every function here takes an already-resolved Clerk token — this
 * file has no Clerk dependency itself, per ADR-016's "no other module
 * or frontend feature imports Clerk directly except main.tsx's
 * ClerkProvider" boundary. The token is supplied by whichever hook
 * calls these (see features/onboarding's session bootstrap, added
 * alongside this file).
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

async function apiFetch<T>(
  path: string,
  token: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers
    }
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Request failed: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** POST /auth/session — find-or-provision, per 08_API_Design.md §7.1. */
export function createSession(token: string): Promise<CreateSessionResponse> {
  return apiFetch<CreateSessionResponse>("/auth/session", token, {
    method: "POST",
    body: JSON.stringify({})
  });
}

/** GET /users/me */
export function getMe(token: string): Promise<UserResponse> {
  return apiFetch<UserResponse>("/users/me", token, { method: "GET" });
}

/** PATCH /users/me */
export function updateMe(
  token: string,
  displayName: string
): Promise<UserResponse> {
  return apiFetch<UserResponse>("/users/me", token, {
    method: "PATCH",
    body: JSON.stringify({ displayName })
  });
}

/** DELETE /users/me — requires the literal confirmation string. */
export function deleteMe(token: string): Promise<void> {
  return apiFetch<void>("/users/me", token, {
    method: "DELETE",
    body: JSON.stringify({ confirm: "DELETE" })
  });
}
