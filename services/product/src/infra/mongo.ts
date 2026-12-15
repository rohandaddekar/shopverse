import mongoose from "mongoose";

import { env } from "@/config/env.js";
import { logger } from "@/infra/logger.js";

export async function connectMongo(): Promise<void> {
  mongoose.connection.on("connected", () => logger.info("MongoDB connected"));
  mongoose.connection.on("disconnected", () =>
    logger.warn("MongoDB disconnected"),
  );
  mongoose.connection.on("error", (err) =>
    logger.error({ err }, "MongoDB error"),
  );

  // Give up after 5s instead of hanging forever if Mongo is down.
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}

// Used by /health.
export function isMongoReady(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
