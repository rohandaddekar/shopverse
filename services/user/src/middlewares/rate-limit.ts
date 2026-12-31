import { TooManyRequestsError } from "@shopverse/errors";
import type { RequestHandler } from "express";

import { logger } from "@/infra/logger.js";
import { redis } from "@/infra/redis.js";

interface RateLimitOptions {
  name: string; // part of the Redis key, so every route has its own counter
  limit: number; // allowed requests per window
  windowSeconds: number;
}

// Counts one request and says how many there are in this window. The counter
// lives in Redis, not in a variable: all copies of the service share it.
async function countRequest(key: string, windowSeconds: number) {
  const [count, , secondsLeft] = await redis
    .multi() // all three commands run together, nothing in between
    .incr(key) // a missing key starts at 0, so the first request gives 1
    .expire(key, windowSeconds, "NX") // NX = only if it has no expiry yet
    .ttl(key)
    .execTyped();

  return { count, secondsLeft };
}

// At most `limit` requests per IP address in `windowSeconds`, then 429.
export function rateLimit({
  name,
  limit,
  windowSeconds,
}: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    const key = `rate-limit:${name}:${req.ip}`;

    let result;
    try {
      result = await countRequest(key, windowSeconds);
    } catch (err) {
      // Redis is down: better no limit for a while than nobody can log in.
      logger.warn({ err }, "Rate limit skipped, Redis command failed");
      next();
      return;
    }

    if (result.count > limit) {
      // Standard header: how many seconds the client should wait.
      res.set("Retry-After", String(result.secondsLeft));
      throw new TooManyRequestsError();
    }
    next();
  };
}
