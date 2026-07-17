import { z } from "zod";

/**
 * Standard cursor-pagination envelope, per 08_API_Design.md §10.1.
 * Used by every paginated collection endpoint — do not create a
 * per-endpoint pagination shape.
 */
export const paginationEnvelope = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean()
  });

/**
 * Standard cursor-pagination query params, per 08_API_Design.md §10.1
 * ("Default and maximum page sizes are consistent across all
 * paginated endpoints, not set per-endpoint"). First used by the
 * Roadmap Content module's topics/problems list endpoints (Phase 2,
 * 11_Implementation_Roadmap.md §4) — every later paginated endpoint
 * should reuse this rather than defining its own limit/cursor shape.
 */
export const paginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});
