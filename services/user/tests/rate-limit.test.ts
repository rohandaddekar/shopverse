import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "@/app.js";
import { connectRedis, redis } from "@/infra/redis.js";

import { registerInput } from "./helpers/users.js";

const app = createApp();

const LIMIT = 5;

// The gateway adds the client's address at the END of X-Forwarded-For.
function login(forwardedFor: string) {
  return request(app)
    .post("/api/users/login")
    .set("X-Forwarded-For", forwardedFor)
    .send({ email: "nobody@example.com", password: "wrong-password" });
}

async function useUpLimit(ip: string) {
  for (let i = 0; i < LIMIT; i++) {
    expect((await login(ip)).status).toBe(401);
  }
}

describe("login rate limit", () => {
  it("answers 429 with Retry-After after too many attempts", async () => {
    await useUpLimit("203.0.113.1");

    const res = await login("203.0.113.1");

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("TOO_MANY_REQUESTS");
    const retryAfter = Number(res.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
  });

  it("doesn't block other clients", async () => {
    await useUpLimit("203.0.113.1");

    expect((await login("203.0.113.2")).status).toBe(401);
  });

  it("can't be avoided with a fake X-Forwarded-For", async () => {
    await useUpLimit("203.0.113.1");

    // The client sent "1.2.3.4", the gateway added the real address.
    expect((await login("1.2.3.4, 203.0.113.1")).status).toBe(429);
  });

  it("allows logins again when the window is over", async () => {
    await useUpLimit("203.0.113.1");
    const [key] = await redis.keys("rate-limit:login:*");
    if (!key) throw new Error("No rate limit key in Redis");

    // Without an expiry the client would stay blocked forever.
    expect(await redis.ttl(key)).toBeGreaterThan(0);
    await redis.expire(key, 0); // = the 60 seconds are over

    expect((await login("203.0.113.1")).status).toBe(401);
  });
});

describe("while Redis is down", () => {
  beforeEach(() => {
    redis.destroy();
  });

  // setup-db.ts empties Redis before every test and needs the connection.
  afterEach(async () => {
    await connectRedis();
  });

  it("still lets users log in", async () => {
    const input = registerInput();
    await request(app).post("/api/users/register").send(input);

    const res = await request(app)
      .post("/api/users/login")
      .send({ email: input.email, password: input.password });

    expect(res.status).toBe(200);
  });
});
