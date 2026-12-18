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
    // Never write secrets to logs: pino-http logs every request/response
    // header, which includes the auth cookies, the mobile Bearer token and
    // the Set-Cookie of login/refresh. Anyone with log access could replay them.
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
      ],
      censor: "[REDACTED]",
    },
  });
}
