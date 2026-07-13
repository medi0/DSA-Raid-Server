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
