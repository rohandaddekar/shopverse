import { Types } from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";
import { redis } from "@/infra/redis.js";

import { insertProduct } from "./helpers/products.js";

const app = createApp();

async function getTotal(query = ""): Promise<number> {
  const res = await request(app).get(`/api/products${query}`);
  expect(res.status).toBe(200);
  return res.body.meta.total as number;
}

describe("cached total of the product list", () => {
  it("is not counted again while it is in the cache", async () => {
    await insertProduct();
    expect(await getTotal()).toBe(1);

    await insertProduct();

    // Old on purpose: the list may show a total that is up to 60 s old.
    expect(await getTotal()).toBe(1);
  });

  it("is counted again when the key is gone", async () => {
    await insertProduct();
    await getTotal();
    await insertProduct();

    await redis.flushDb(); // same effect as the TTL running out

    expect(await getTotal()).toBe(2);
  });

  it("expires after at most 60 seconds", async () => {
    await getTotal();

    const [key] = await redis.keys("products:total:*");
    const ttl = await redis.ttl(key ?? "");

    // -1 would mean: never expires.
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60);
  });

  it("is separate for every filter", async () => {
    const shoes = new Types.ObjectId().toString();
    await insertProduct({ categoryId: shoes, price: 10000 });
    await insertProduct({ categoryId: shoes, price: 20000 });
    await insertProduct({ price: 30000 });

    expect(await getTotal()).toBe(3);
    expect(await getTotal(`?categoryId=${shoes}`)).toBe(2);
    expect(await getTotal("?minPrice=20000")).toBe(2);
    expect(await getTotal("?maxPrice=10000")).toBe(1);
    expect(await getTotal(`?categoryId=${shoes}&minPrice=20000`)).toBe(1);
  });

  it("also caches a total of 0", async () => {
    expect(await getTotal()).toBe(0);
    await insertProduct();

    expect(await getTotal()).toBe(0);
  });
});
