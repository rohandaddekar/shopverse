import {
  CreateProductSchema,
  IdParamsSchema,
  PaginationQuerySchema,
  UpdateProductSchema,
} from "@shopverse/shared-types";
import { Router } from "express";

import { requireAuth, requireRole } from "@/middlewares/auth.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "@/middlewares/validate.js";
import {
  createProductController,
  deleteProductController,
  getProductController,
  listProductsController,
  updateProductController,
} from "@/product.controller.js";

export const productRouter = Router();

productRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  validateBody(CreateProductSchema),
  createProductController,
);

productRouter.get(
  "/",
  validateQuery(PaginationQuerySchema),
  listProductsController,
);

productRouter.get("/:id", validateParams(IdParamsSchema), getProductController);

productRouter.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateParams(IdParamsSchema),
  validateBody(UpdateProductSchema),
  updateProductController,
);

productRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  validateParams(IdParamsSchema),
  deleteProductController,
);
