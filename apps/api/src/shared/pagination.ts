/**
 * Cursor-pagination slicing helper (08_API_Design.md §10.1). No
 * domain-entity ownership — usable by any module's list endpoint
 * (10_Project_Structure.md §5.6). First used by Roadmap Content's
 * topics/problems list services (Phase 2).
 *
 * Callers fetch `limit + 1` rows ordered by a stable, unique-keyed
 * sort and pass the result here — this determines hasMore/nextCursor
 * from that single over-fetch, without a second COUNT query.
 */
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;

export function paginate<T extends { id: string }>(
  rows: T[],
  limit: number
): { items: T[]; nextCursor: string | null; hasMore: boolean } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  const nextCursor = hasMore && last ? last.id : null;
  return { items, nextCursor, hasMore };
}
