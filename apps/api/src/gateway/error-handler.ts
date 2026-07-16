import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";

/**
 * Standard error response shape, per 08_API_Design.md §9.1 /
 * packages/schemas/src/common/error.schema.ts. Every route's error
 * path flows through this handler — no per-route error shapes.
 */
export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const correlationId = randomUUID();
  request.log.error({ err: error, correlationId }, "request failed");

  // Request-shape validation failure (08_API_Design.md §9.2: 400),
  // per §8 item 4's "specific, not generic" requirement. Routes call
  // schema.parse(request.body) directly (create-session, update-me,
  // delete-me), which throws a raw ZodError — it has no `statusCode`
  // property, so without this branch every validation failure fell
  // through to the generic 500 path below.
  if (error instanceof ZodError) {
    reply.status(400).send({
      code: "VALIDATION_FAILED",
      message: "Request validation failed.",
      fieldErrors: error.issues.map((issue) => ({
        field: issue.path.join(".") || "(body)",
        issue: issue.message
      })),
      correlationId
    });
    return;
  }

  const statusCode = error.statusCode ?? 500;
  reply.status(statusCode).send({
    code: error.code ?? "INTERNAL_ERROR",
    message: statusCode >= 500 ? "Something went wrong." : error.message,
    correlationId
  });
}
