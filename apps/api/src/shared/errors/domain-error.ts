/**
 * Shared domain error classes, per 08_API_Design.md §9.2's HTTP status
 * code table. These follow the exact `statusCode` / `code` convention
 * already established by `InvalidTokenError` in
 * gateway/auth/verify-token.ts, which the existing errorHandler
 * (gateway/error-handler.ts) already reads off any thrown error —
 * no change to error-handler.ts is required to support these.
 *
 * Per 08_API_Design.md §8 item 4, messages here are specific and
 * actionable, never a generic "invalid request" — consistent with
 * 06_System_Architecture.md §14 principle 3's honesty requirement.
 */

export class NotFoundError extends Error {
  statusCode = 404;
  code = "NOT_FOUND";
}

export class ConflictError extends Error {
  statusCode = 409;
  code = "CONFLICT";
}

export class ValidationError extends Error {
  statusCode = 422;
  code = "VALIDATION_FAILED";
}

export class UnauthorizedError extends Error {
  statusCode = 401;
  code = "UNAUTHENTICATED";
}

export class ForbiddenError extends Error {
  statusCode = 403;
  code = "FORBIDDEN";
}
