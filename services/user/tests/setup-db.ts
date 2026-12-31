import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach } from "vitest";

import { connectMongo, disconnectMongo } from "@/infra/mongo.js";
import { connectRedis, disconnectRedis, redis } from "@/infra/redis.js";
import { RefreshTokenModel } from "@/refresh-token.model.js";
import { UserModel } from "@/user.model.js";

beforeAll(async () => {
  await Promise.all([connectMongo(), connectRedis()]);
  // Same as server.ts: build the unique indexes (email, tokenHash), so a
  // duplicate email → 409.
  await Promise.all([UserModel.init(), RefreshTokenModel.init()]);
});

// Every test starts with empty collections (indexes stay) and empty counters.
beforeEach(async () => {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB is not connected");

  const collections = await db.collections();
  await Promise.all([
    ...collections.map((c) => c.deleteMany({})),
    redis.flushDb(), // only this worker's database, never the dev one
  ]);
});

afterAll(async () => {
  await Promise.all([disconnectMongo(), disconnectRedis()]);
});
