import { inject } from "vitest";

// Runs before setup-db.ts and before every test file's imports.
// src/config/env.ts reads process.env ONCE when it's first imported,
// so these values must exist before anything imports it.

// One database per worker process: test files run in parallel and
// must not wipe each other's data.
const workerId = process.env.VITEST_POOL_ID ?? "0";
const baseUri = inject("mongoUri").replace(/\/$/, "");

process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "fatal"; // keep test output readable
process.env.MONGO_URI = `${baseUri}/users_test_${workerId}`;
// Redis has 16 numbered databases: 0 = development, 1-10 = product-service
// tests, 11-15 = these tests (both suites can run at the same time).
process.env.REDIS_URL = `redis://localhost:6379/${(Number(workerId) % 5) + 11}`;
process.env.JWT_ACCESS_SECRET = "test-secret-that-is-at-least-32-characters";
// bcrypt cost 4 (the minimum) instead of 12: every register/login hashes a
// password, and cost 12 (~250 ms each) would make the suite slow. The
// security of the cost factor is not what these tests check.
process.env.BCRYPT_COST = "4";
