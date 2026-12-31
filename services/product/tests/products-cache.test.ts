import { Types } from "mongoose";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApp } from "@/app.js";
import { redis } from "@/infra/redis.js";
import { ProductModel } from "@/product.model.js";

import { authCookie } from "./helpers/auth.js";
import { insertProduct } from "./helpers/products.js";

const app = createApp();

const admin = authCookie("admin");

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

describe("cached product detail", () => {
  const getProduct = (id: string) => request(app).get(`/api/products/${id}`);
  const patchProduct = (id: string, body: object) =>
    request(app).patch(`/api/products/${id}`).set("Cookie", admin).send(body);

  it("comes from the cache the second time, with the same body", async () => {
    const id = await insertProduct({ price: 50000 });
    const first = await getProduct(id);

    // Behind the service's back, so nothing deletes the key.
    await ProductModel.updateOne({ _id: id }, { price: 40000 });
    const second = await getProduct(id);

    expect(second.body).toEqual(first.body);
    expect(second.body.data.price).toBe(50000);
  });

  it("shows the new price right after an update", async () => {
    const id = await insertProduct({ price: 50000 });
    await getProduct(id);

    expect((await patchProduct(id, { price: 40000 })).status).toBe(200);

    expect((await getProduct(id)).body.data.price).toBe(40000);
  });

  it("is hidden right after it is archived", async () => {
    const id = await insertProduct();
    await getProduct(id);

    await patchProduct(id, { status: "archived" });

    expect((await getProduct(id)).status).toBe(404);
  });

  it("is gone right after it is deleted", async () => {
    const id = await insertProduct();
    await getProduct(id);

    await request(app).delete(`/api/products/${id}`).set("Cookie", admin);

    expect((await getProduct(id)).status).toBe(404);
  });

  it("never puts a draft in the cache", async () => {
    const id = await insertProduct({ status: "draft" });
    await getProduct(id);

    expect(await redis.exists(`products:detail:${id}`)).toBe(0);
  });

  it("expires, in case a delete was missed", async () => {
    const id = await insertProduct();
    await getProduct(id);

    const ttl = await redis.ttl(`products:detail:${id}`);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(300);
  });
});

describe("many requests for the same total at the same time", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("count only once", async () => {
    await insertProduct();
    const count = vi.spyOn(ProductModel, "countDocuments");

    const totals = await Promise.all(
      Array.from({ length: 20 }, () => getTotal()),
    );

    expect(totals).toEqual(Array(20).fill(1));
    expect(count).toHaveBeenCalledTimes(1);
  });

  it("don't mix up different filters", async () => {
    await insertProduct({ price: 10000 });
    await insertProduct({ price: 30000 });

    const totals = await Promise.all([
      getTotal(),
      getTotal("?maxPrice=10000"),
      getTotal("?maxPrice=5000"),
    ]);

    expect(totals).toEqual([2, 1, 0]);
  });

  it("can try again after a failed count", async () => {
    await insertProduct();
    vi.spyOn(ProductModel, "countDocuments").mockImplementationOnce(() => {
      throw new Error("Mongo is down");
    });

    expect((await request(app).get("/api/products")).status).toBe(500);

    expect(await getTotal()).toBe(1);
  });
});
