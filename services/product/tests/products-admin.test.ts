import { Types } from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

import { authBearer, authCookie } from "./helpers/auth.js";
import { insertProduct, productInput } from "./helpers/products.js";

const app = createApp();
const admin = authCookie("admin");
const customer = authCookie("customer");

describe("POST /api/products", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app).post("/api/products").send(productInput());

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("accepts an admin token as Authorization: Bearer (mobile app)", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", authBearer("admin"))
      .send(productInput());

    expect(res.status).toBe(201);
  });

  it("returns 403 for a customer", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Cookie", customer)
      .send(productInput());

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("creates a product as admin, with defaults applied", async () => {
    // Only the required fields: the schema must fill in the rest.
    const res = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send({
        sku: "SHOE-001",
        title: "Running shoe",
        slug: "running-shoe",
        brand: "Acme",
        categoryId: new Types.ObjectId().toString(),
        price: 49900,
        mrp: 59900,
        stock: 5,
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      sku: "SHOE-001",
      description: "",
      images: [],
      attributes: {},
      status: "draft", // new products are drafts until published
      rating: { avg: 0, count: 0 },
    });
    expect(res.body.data.id).toMatch(/^[a-f0-9]{24}$/);
  });

  it("rejects price > mrp with a field error on price", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send(productInput({ price: 70000, mrp: 50000 }));

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: "price", message: "Price cannot be greater than MRP" },
    ]);
  });

  it("returns 409 for a duplicate sku", async () => {
    await insertProduct({ sku: "DUP-1" });

    const res = await request(app)
      .post("/api/products")
      .set("Cookie", admin)
      .send(productInput({ sku: "DUP-1" }));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });
});

describe("PATCH /api/products/:id", () => {
  it("updates only the sent fields", async () => {
    const id = await insertProduct({ title: "Old", stock: 10 });

    const res = await request(app)
      .patch(`/api/products/${id}`)
      .set("Cookie", admin)
      .send({ title: "New" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id, title: "New", stock: 10 });
  });

  it("checks price against the EXISTING mrp", async () => {
    const id = await insertProduct({ price: 40000, mrp: 50000 });

    const res = await request(app)
      .patch(`/api/products/${id}`)
      .set("Cookie", admin)
      .send({ price: 60000 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("Price cannot be greater than MRP");
  });

  it("rejects an empty body", async () => {
    const id = await insertProduct();

    const res = await request(app)
      .patch(`/api/products/${id}`)
      .set("Cookie", admin)
      .send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/products/:id", () => {
  it("deletes once (204), then 404", async () => {
    const id = await insertProduct();

    const first = await request(app)
      .delete(`/api/products/${id}`)
      .set("Cookie", admin);
    const second = await request(app)
      .delete(`/api/products/${id}`)
      .set("Cookie", admin);

    expect(first.status).toBe(204);
    expect(first.body).toEqual({});
    expect(second.status).toBe(404);
  });
});
