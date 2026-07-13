import pino from "pino";

/**
 * Structured, correlated logging (06_System_Architecture.md §13, §16).
 * Every module logs through this instance so cross-module incidents
 * are traceable without per-module custom tooling.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info"
});
