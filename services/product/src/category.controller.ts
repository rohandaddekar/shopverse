import type { RequestHandler } from "express";

import { listCategoriesCommand } from "@/category.service.js";

export const listCategoriesController: RequestHandler = async (_req, res) => {
  const categories = await listCategoriesCommand();

  res.status(200).json({ data: categories });
};
