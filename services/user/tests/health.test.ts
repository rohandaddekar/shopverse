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
      service: "user-service",
      mongo: "up",
    });
  });
});
