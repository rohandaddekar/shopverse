import { pino, type Logger } from "pino";

export type { Logger };

export function createLogger(service: string): Logger {
  return pino({
    level: process.env.LOG_LEVEL ?? "info",
    // Added to every log line → lets us filter logs per service later.
    base: { service },
    // "2026-11-27T10:00:00.000Z" instead of a unix number.
    timestamp: pino.stdTimeFunctions.isoTime,
    // "level":"info" instead of "level":30 — easier to search.
    formatters: {
      level: (label) => ({ level: label }),
    },
  });
}
