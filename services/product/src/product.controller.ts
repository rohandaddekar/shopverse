import type {
  CreateProductInput,
  IdParams,
  ProductListQuery,
  UpdateProductInput,
} from "@shopverse/shared-types";
import type { RequestHandler } from "express";

import {
  createProductCommand,
  deleteProductCommand,
  getActiveProductCommand,
  listProductsCommand,
  updateProductCommand,
} from "@/product.service.js";

export const createProductController: RequestHandler = async (_req, res) => {
  const input = res.locals.validatedBody as CreateProductInput;
  const product = await createProductCommand(input);

  res.status(201).json({
    data: product,
  });
};

export const listProductsController: RequestHandler = async (_req, res) => {
  const query = res.locals.validatedQuery as ProductListQuery;
  const result = await listProductsCommand(query);

  res.status(200).json(result);
};

export const getProductController: RequestHandler = async (_req, res) => {
  const { id } = res.locals.validatedParams as IdParams;

  const product = await getActiveProductCommand(id);

  res.status(200).json({
    data: product,
  });
};

export const updateProductController: RequestHandler = async (_req, res) => {
  const { id } = res.locals.validatedParams as IdParams;
  const input = res.locals.validatedBody as UpdateProductInput;

  const product = await updateProductCommand(id, input);

  res.status(200).json({
    data: product,
  });
};

export const deleteProductController: RequestHandler = async (_req, res) => {
  const { id } = res.locals.validatedParams as IdParams;

  await deleteProductCommand(id);
  res.status(204).send();
};
