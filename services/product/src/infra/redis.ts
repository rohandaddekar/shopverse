import { createClient } from "redis";

import { env } from "@/config/env.js";
import { logger } from "@/infra/logger.js";

// One connection for the whole service. Many requests can use it at the same
// time, so there is no need for one connection per request.
export const redis = createClient({
  url: env.REDIS_URL,
  // While Redis is down, commands fail at once. The default keeps them in a
  // queue for 5 s, and the user's request waits with them.
  disableOfflineQueue: true,
});

redis.on("ready", () => logger.info("Redis connected"));
// Required: without an "error" listener, a lost connection crashes Node.
redis.on("error", (err: unknown) => logger.error({ err }, "Redis error"));

export async function connectRedis(): Promise<void> {
  await redis.connect();
}

// Waits for running commands, then closes the connection.
export async function disconnectRedis(): Promise<void> {
  await redis.close();
}
