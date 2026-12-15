import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

const app = createApp();

describe("GET /health", () => {
  it("returns 200 when MongoDB is connected", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      service: "product-service",
      mongo: "up",
    });
  });
});

describe("unknown routes", () => {
  it("returns the JSON error shape with the incoming request id", async () => {
    const res = await request(app)
      .get("/api/nope")
      .set("X-Request-Id", "test-request-1");

    expect(res.status).toBe(404);
    expect(res.headers["x-request-id"]).toBe("test-request-1");
    expect(res.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route GET /api/nope not found",
        requestId: "test-request-1",
      },
    });
  });
});
