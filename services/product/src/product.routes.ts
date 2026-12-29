import {
  CreateProductSchema,
  IdParamsSchema,
  ProductListQuerySchema,
  PRODUCT_ROUTES,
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
  PRODUCT_ROUTES.list,
  requireAuth,
  requireRole("admin"),
  validateBody(CreateProductSchema),
  createProductController,
);

productRouter.get(
  PRODUCT_ROUTES.list,
  validateQuery(ProductListQuerySchema),
  listProductsController,
);

productRouter.get(
  PRODUCT_ROUTES.byId,
  validateParams(IdParamsSchema),
  getProductController,
);

productRouter.patch(
  PRODUCT_ROUTES.byId,
  requireAuth,
  requireRole("admin"),
  validateParams(IdParamsSchema),
  validateBody(UpdateProductSchema),
  updateProductController,
);

productRouter.delete(
  PRODUCT_ROUTES.byId,
  requireAuth,
  requireRole("admin"),
  validateParams(IdParamsSchema),
  deleteProductController,
);
