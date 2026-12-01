import { Router } from "express";
import {
  CreateProductSchema,
  IdParamsSchema,
  PaginationQuerySchema,
  UpdateProductSchema,
} from "@shopverse/shared-types";
import {
  createProductController,
  deleteProductController,
  getProductController,
  listProductsController,
  updateProductController,
} from "@/product.controller.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "@/middlewares/validate.js";

export const productRouter = Router();

productRouter.post(
  "/",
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
  validateParams(IdParamsSchema),
  validateBody(UpdateProductSchema),
  updateProductController,
);

productRouter.delete(
  "/:id",
  validateParams(IdParamsSchema),
  deleteProductController,
);
