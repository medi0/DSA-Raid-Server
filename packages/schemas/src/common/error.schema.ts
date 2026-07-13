import { z } from "zod";

/**
 * Standard error response shape, per 08_API_Design.md §9.1.
 * Every endpoint's error path conforms to this — no per-endpoint
 * error shapes.
 */
export const errorResponseSchema = z.object({
  code: z.string(),
  message: z.string(),
  fieldErrors: z
    .array(z.object({ field: z.string(), issue: z.string() }))
    .optional(),
  correlationId: z.string()
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
