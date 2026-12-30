import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach } from "vitest";

import { connectMongo, disconnectMongo } from "@/infra/mongo.js";
import { connectRedis, disconnectRedis, redis } from "@/infra/redis.js";
import { ProductModel } from "@/product.model.js";

beforeAll(async () => {
  await Promise.all([connectMongo(), connectRedis()]);
  // Same as server.ts: build the unique indexes (sku, slug), so a duplicate → 409.
  await ProductModel.init();
});

// Every test starts with empty collections (indexes stay) and an empty cache.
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
