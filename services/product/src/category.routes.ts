import { CATEGORY_ROUTES } from "@shopverse/shared-types";
import { Router } from "express";

import { listCategoriesController } from "@/category.controller.js";

export const categoryRouter = Router();

categoryRouter.get(CATEGORY_ROUTES.list, listCategoriesController);
