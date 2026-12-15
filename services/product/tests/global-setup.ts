import { MongoMemoryServer } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

// Vitest runs this ONCE in the main process, before any test file.
// It starts a real mongod binary (downloaded once, then cached) on a free port.
export default async function setup(project: TestProject) {
  const mongo = await MongoMemoryServer.create({
    binary: { version: "8.0.4" }, // same major as docker-compose (mongo:8.0)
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
