import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

import { insertProduct } from "./helpers/products.js";

const app = createApp();

async function readMetrics(): Promise<string> {
  const res = await request(app).get("/metrics");
  expect(res.status).toBe(200);
  return res.text;
}

// The start of a "how many requests" line, up to the number.
function countLine(method: string, route: string, status: number): string {
  return `http_request_duration_seconds_count{method="${method}",route="${route}",status_code="${status}"}`;
}

describe("GET /metrics", () => {
  it("returns Node's own metrics as plain text", async () => {
    const res = await request(app).get("/metrics");

    expect(res.headers["content-type"]).toContain("text/plain");
    expect(res.text).toContain("process_resident_memory_bytes");
    expect(res.text).toContain("nodejs_eventloop_lag_seconds");
  });

  it("counts different products under one route", async () => {
    const first = await insertProduct();
    const second = await insertProduct();

    await request(app).get(`/api/products/${first}`);
    await request(app).get(`/api/products/${second}`);

    const text = await readMetrics();
    expect(text).toContain(`${countLine("GET", "/api/products/:id", 200)} 2`);
    expect(text).not.toContain(first);
  });

  it("keeps the full route when the request fails", async () => {
    await request(app).get("/api/products/not-an-id");

    expect(await readMetrics()).toContain(
      `${countLine("GET", "/api/products/:id", 400)} 1`,
    );
  });

  it("measures a request with a broken JSON body", async () => {
    await request(app)
      .post("/api/products")
      .set("Content-Type", "application/json")
      .send("{broken");

    expect(await readMetrics()).toContain(
      `${countLine("POST", "unmatched", 400)} 1`,
    );
  });

  it("measures the database commands of a request", async () => {
    await request(app).get("/api/products");

    const text = await readMetrics();
    expect(text).toContain('db_command_duration_seconds_count{command="find"}');
    // countDocuments() is sent to MongoDB as an "aggregate" command.
    expect(text).toContain(
      'db_command_duration_seconds_count{command="aggregate"}',
    );
  });

  it("does not measure health checks", async () => {
    await request(app).get("/health");

    expect(await readMetrics()).not.toContain("/health");
  });
});
