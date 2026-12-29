import request from "supertest";
import { expect, it } from "vitest";

import { createApp } from "@/app.js";
import { CategoryModel } from "@/category.model.js";

it("GET /api/categories lists every category, parents before children", async () => {
  const parent = await CategoryModel.create({
    name: "Clothing",
    slug: "clothing",
    path: "clothing",
  });
  const child = await CategoryModel.create({
    name: "Shoes",
    slug: "clothing-shoes",
    path: "clothing/shoes",
    parentId: parent._id,
  });

  const res = await request(createApp()).get("/api/categories");

  expect(res.status).toBe(200);
  expect(res.body).toEqual({
    data: [
      { id: parent.id, name: "Clothing", parentId: null },
      { id: child.id, name: "Shoes", parentId: parent.id },
    ],
  });
});
