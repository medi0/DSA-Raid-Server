import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";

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

  const statusCode = error.statusCode ?? 500;
  reply.status(statusCode).send({
    code: error.code ?? "INTERNAL_ERROR",
    message: statusCode >= 500 ? "Something went wrong." : error.message,
    correlationId
  });
}
