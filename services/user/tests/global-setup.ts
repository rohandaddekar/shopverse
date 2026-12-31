import { MongoMemoryServer } from "mongodb-memory-server";
import { createClient } from "redis";
import type { TestProject } from "vitest/node";

// The tests use the Redis from docker compose. Check it first: without this,
// every test file would wait 30 s and fail with an unclear timeout.
async function checkRedis() {
  const client = createClient({
    url: "redis://localhost:6379",
    socket: { reconnectStrategy: false }, // one try, no endless retries
  });
  client.on("error", () => {}); // connect() below reports the problem

  try {
    await client.connect();
  } catch (cause) {
    throw new Error(
      "Redis is not running. Start it: docker compose up -d redis",
      { cause },
    );
  }
  await client.close();
}

// Vitest runs this ONCE in the main process, before any test file.
// It starts a real mongod binary (downloaded once, then cached) on a free port.
export default async function setup(project: TestProject) {
  await checkRedis();

  const mongo = await MongoMemoryServer.create({
    binary: { version: "8.0.4" }, // same major as docker-compose (mongo:8.0)
    instance: {
      // Default 10 s. A busy dev machine (Docker, low free RAM, slow disk)
      // can need longer to start mongod; a slow start is not a test failure.
      launchTimeout: 30_000,
      // mongod's default cache = 50% of (RAM - 1 GB) (~7.5 GB here). A test
      // database holds a few documents: 0.25 GB is plenty and keeps mongod
      // from fighting the rest of the machine for memory.
      args: ["--wiredTigerCacheSizeGB", "0.25"],
    },
  });

  // Test files run in other processes → share the URI via provide/inject.
  project.provide("mongoUri", mongo.getUri());

  // Returned function = teardown, runs after all test files.
  return async () => {
    await mongo.stop();
  };
}

// Types for inject("mongoUri") in the test files.
declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}
