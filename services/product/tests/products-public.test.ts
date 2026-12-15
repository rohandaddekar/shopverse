import { Types } from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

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
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2 });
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
    expect(page3.body.meta).toEqual({ page: 3, limit: 2, total: 5 });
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
