import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

const app = createApp();

describe("GET /metrics", () => {
  it("measures requests per route and status code", async () => {
    await request(app).get("/api/users/me"); // not logged in

    const res = await request(app).get("/metrics");

    expect(res.status).toBe(200);
    expect(res.text).toContain(
      'http_request_duration_seconds_count{method="GET",route="/api/users/me",status_code="401"} 1',
    );
  });
});
