import { Types } from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";
import { ProductModel } from "@/product.model.js";

import { insertProduct } from "./helpers/products.js";

const app = createApp();

describe("GET /api/products", () => {
  it("lists only active products, with pagination meta", async () => {
    await insertProduct({ title: "Active 1" });
    await insertProduct({ title: "Active 2" });
    await insertProduct({ title: "Draft", status: "draft" });
    await insertProduct({ title: "Archived", status: "archived" });

    const res = await request(app).get("/api/products");

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 2,
      nextCursor: null,
    });
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((p: { title: string }) => p.title).sort()).toEqual(
      ["Active 1", "Active 2"],
    );
  });

  it("paginates without repeating or skipping items", async () => {
    for (let i = 0; i < 5; i++) await insertProduct();

    const page1 = await request(app).get("/api/products?page=1&limit=2");
    const page2 = await request(app).get("/api/products?page=2&limit=2");
    const page3 = await request(app).get("/api/products?page=3&limit=2");

    const ids = [page1, page2, page3].flatMap((res) =>
      (res.body.data as { id: string }[]).map((p) => p.id),
    );
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
    expect(page3.body.meta).toEqual({
      page: 3,
      limit: 2,
      total: 5,
      nextCursor: null,
    });
  });

  it("rejects an invalid limit with 400 and field details", async () => {
    const res = await request(app).get("/api/products?limit=500");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details).toEqual([
      { field: "limit", message: expect.any(String) },
    ]);
  });
});

describe("GET /api/products with a cursor", () => {
  const ids = (res: request.Response) =>
    (res.body.data as { id: string }[]).map((p) => p.id);

  const list = (params: Record<string, string | number>) =>
    request(app).get("/api/products").query(params);

  // Follows nextCursor from page 1 to the end, like a client would.
  async function readAll(params: Record<string, string | number>) {
    const seen: string[] = [];
    let res = await list(params);
    seen.push(...ids(res));

    while (res.body.meta.nextCursor) {
      res = await list({ ...params, cursor: res.body.meta.nextCursor });
      expect(res.status).toBe(200);
      seen.push(...ids(res));
    }
    return { seen, last: res };
  }

  it("reads the whole list once, even when products share a createdAt", async () => {
    for (let i = 0; i < 5; i++) await insertProduct();
    // Directly in the collection: Mongoose doesn't allow changing createdAt.
    await ProductModel.collection.updateMany(
      {},
      { $set: { createdAt: new Date("2026-01-01T00:00:00.000Z") } },
    );

    const { seen, last } = await readAll({ limit: 2 });
    const all = await list({ limit: 100 });

    expect(seen).toHaveLength(5);
    expect(seen).toEqual(ids(all));
    // No page and no total: a cursor request doesn't count.
    expect(last.body.meta).toEqual({ limit: 2, nextCursor: null });
  });

  it("ends without an extra empty page when the last page is full", async () => {
    for (let i = 0; i < 4; i++) await insertProduct();

    const page1 = await list({ limit: 2 });
    const page2 = await list({ limit: 2, cursor: page1.body.meta.nextCursor });

    expect(page2.body.data).toHaveLength(2);
    expect(page2.body.meta.nextCursor).toBeNull();
  });

  it("doesn't repeat a product when a new one is added in between", async () => {
    for (let i = 0; i < 4; i++) await insertProduct();

    const page1 = await list({ limit: 2 });
    await insertProduct({ title: "Brand new" });
    const byPage = await list({ limit: 2, page: 2 });
    const byCursor = await list({
      limit: 2,
      cursor: page1.body.meta.nextCursor,
    });

    // The page number shows the last product of page 1 again...
    expect(ids(byPage)[0]).toBe(ids(page1)[1]);
    // ...the bookmark doesn't.
    expect(ids(byCursor)).not.toContain(ids(page1)[1]);
    expect(byCursor.body.data).toHaveLength(2);
  });

  it("keeps the filters and still hides drafts", async () => {
    const shoes = new Types.ObjectId().toString();
    const expected: string[] = [];
    for (let i = 0; i < 3; i++) {
      expected.unshift(await insertProduct({ categoryId: shoes }));
      await insertProduct();
      await insertProduct({ categoryId: shoes, status: "draft" });
    }

    const { seen } = await readAll({ limit: 1, categoryId: shoes });

    expect(seen).toEqual(expected);
  });

  it.each([
    ["not base64 JSON", "hello"],
    ["an empty string", ""],
    ["JSON with the wrong fields", Buffer.from("{}").toString("base64url")],
  ])("rejects %s with 400", async (_name, cursor) => {
    const res = await list({ cursor });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: "cursor", message: "Must be a valid cursor" },
    ]);
  });
});

describe("GET /api/products with filters", () => {
  const titles = (res: request.Response) =>
    (res.body.data as { title: string }[]).map((p) => p.title).sort();

  it("filters by category, and total counts only that category", async () => {
    const shoes = new Types.ObjectId().toString();
    await insertProduct({ title: "Shoe 1", categoryId: shoes });
    await insertProduct({ title: "Shoe 2", categoryId: shoes });
    await insertProduct({ title: "Ring" });

    const res = await request(app).get(`/api/products?categoryId=${shoes}`);

    expect(titles(res)).toEqual(["Shoe 1", "Shoe 2"]);
    expect(res.body.meta.total).toBe(2);
  });

  it("filters by price range, both ends included", async () => {
    await insertProduct({ title: "99", price: 9900 });
    await insertProduct({ title: "100", price: 10000 });
    await insertProduct({ title: "200", price: 20000 });
    await insertProduct({ title: "201", price: 20100 });

    const both = await request(app).get(
      "/api/products?minPrice=10000&maxPrice=20000",
    );
    const onlyMin = await request(app).get("/api/products?minPrice=20000");
    const onlyMax = await request(app).get("/api/products?maxPrice=10000");

    expect(titles(both)).toEqual(["100", "200"]);
    expect(titles(onlyMin)).toEqual(["200", "201"]);
    expect(titles(onlyMax)).toEqual(["100", "99"]);
  });

  it("never shows drafts, even when the client asks for them", async () => {
    const shoes = new Types.ObjectId().toString();
    await insertProduct({ categoryId: shoes, status: "draft" });

    const res = await request(app).get(
      `/api/products?categoryId=${shoes}&status=draft`,
    );

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it.each([
    ["categoryId=shoes", "categoryId"],
    ["minPrice=-1", "minPrice"],
    ["maxPrice=abc", "maxPrice"],
    ["minPrice=200&maxPrice=100", "minPrice"],
  ])("rejects ?%s with 400", async (query, field) => {
    const res = await request(app).get(`/api/products?${query}`);

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field, message: expect.any(String) },
    ]);
  });
});

describe("GET /api/products/:id", () => {
  it("returns an active product", async () => {
    const id = await insertProduct({ title: "Running shoes", price: 129900 });

    const res = await request(app).get(`/api/products/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id,
      title: "Running shoes",
      price: 129900,
      rating: { avg: 0, count: 0 },
    });
    // Repository maps Mongo → domain object: no _id / __v leak out.
    expect(res.body.data).not.toHaveProperty("_id");
    expect(res.body.data).not.toHaveProperty("__v");
  });

  it("hides draft products (404, not 403)", async () => {
    const id = await insertProduct({ status: "draft" });

    const res = await request(app).get(`/api/products/${id}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 for an id that doesn't exist", async () => {
    const id = new Types.ObjectId().toString();

    const res = await request(app).get(`/api/products/${id}`);

    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid id", async () => {
    const res = await request(app).get("/api/products/not-an-id");

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: "id", message: "Must be a valid id" },
    ]);
  });
});
