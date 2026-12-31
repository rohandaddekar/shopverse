import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "@/app.js";
import { connectRedis, redis } from "@/infra/redis.js";

import { authCookie } from "./helpers/auth.js";
import { insertProduct } from "./helpers/products.js";

const app = createApp();

const admin = authCookie("admin");

describe("while Redis is down", () => {
  // Closes our connection, so every Redis command fails.
  beforeEach(() => {
    redis.destroy();
  });

  // setup-db.ts empties the cache before every test and needs the connection.
  afterEach(async () => {
    await connectRedis();
  });

  it("lists the products with the right total", async () => {
    await insertProduct();
    await insertProduct();

    const res = await request(app).get("/api/products");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta.total).toBe(2);
  });

  it("shows a product", async () => {
    const id = await insertProduct({ price: 50000 });

    const res = await request(app).get(`/api/products/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.price).toBe(50000);
  });

  it("still lets an admin change and delete a product", async () => {
    const id = await insertProduct({ price: 50000 });
    const url = `/api/products/${id}`;

    const patched = await request(app)
      .patch(url)
      .set("Cookie", admin)
      .send({ price: 40000 });
    expect(patched.status).toBe(200);
    expect((await request(app).get(url)).body.data.price).toBe(40000);

    const deleted = await request(app).delete(url).set("Cookie", admin);
    expect(deleted.status).toBe(204);
  });
});
