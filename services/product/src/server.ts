import { createApp } from "@/app.js";
import { CategoryModel } from "@/category.model.js";
import { env } from "@/config/env.js";
import { logger } from "@/infra/logger.js";
import { connectMongo, disconnectMongo } from "@/infra/mongo.js";
import { connectRedis, disconnectRedis } from "@/infra/redis.js";
import { ProductModel } from "@/product.model.js";

async function main() {
  await connectMongo();

  // Not awaited: the service must also start while Redis is down. The client
  // keeps trying to connect in the background.
  connectRedis().catch((err: unknown) => {
    logger.error({ err }, "Could not connect to Redis");
  });

  // Wait until Mongoose has built the schema's indexes (unique sku/slug).
  // Throws if it can't (e.g. existing duplicates) → we crash instead of
  // running without the uniqueness guarantee.
  await ProductModel.init();
  await CategoryModel.init();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "product-service listening");
  });

  // Graceful shutdown: stop accepting new requests, finish current ones,
  // close the DB connection, then exit. Docker/K8s send SIGTERM on stop.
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
    // Force-exit if something hangs for more than 10s.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.fatal({ err }, "Failed to start");
  process.exit(1);
});
