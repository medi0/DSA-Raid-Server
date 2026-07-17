/**
 * Shared fetch helper for every api-client/*.ts resource-group file
 * (08_API_Design.md §4, api-client/README.md). Extracted from
 * session.ts (Phase 1) so roadmap.ts (Phase 2) and every later
 * resource-group file reuse the same request/error handling instead
 * of duplicating it — no behavior change from Phase 1's version.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function apiFetch<T>(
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
