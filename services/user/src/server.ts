import { createApp } from "@/app.js";
import { env } from "@/config/env.js";
import { logger } from "@/infra/logger.js";
import { connectMongo, disconnectMongo } from "@/infra/mongo.js";
import { connectRedis, disconnectRedis } from "@/infra/redis.js";
import { RefreshTokenModel } from "@/refresh-token.model.js";
import { UserModel } from "@/user.model.js";

async function main() {
  await connectMongo();

  // Not awaited: the service must also start while Redis is down. The client
  // keeps trying to connect in the background.
  connectRedis().catch((err: unknown) => {
    logger.error({ err }, "Could not connect to Redis");
  });

  // Build unique (email, tokenHash) + TTL (expiresAt) indexes before serving.
  await Promise.all([UserModel.init(), RefreshTokenModel.init()]);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "user-service listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down");
    server.close(() => {
      Promise.all([disconnectMongo(), disconnectRedis()])
        .then(() => process.exit(0))
        .catch((err: unknown) => {
          logger.error({ err }, "Failed to disconnect during shutdown");
          process.exit(1);
        });
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.fatal({ err }, "Failed to start");
  process.exit(1);
});
