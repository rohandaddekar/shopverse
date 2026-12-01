import { env } from "@/config/env.js";
import { logger } from "@/infra/logger.js";
import { connectMongo, disconnectMongo } from "@/infra/mongo.js";
import { createApp } from "@/app.js";
import { UserModel } from "@/user.model.js";
import { RefreshTokenModel } from "@/refresh-token.model.js";

async function main() {
  await connectMongo();

  // Build unique (email, tokenHash) + TTL (expiresAt) indexes before serving.
  await Promise.all([UserModel.init(), RefreshTokenModel.init()]);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "user-service listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down");
    server.close(async () => {
      await disconnectMongo();
      process.exit(0);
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
