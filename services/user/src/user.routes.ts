import {
  LoginSchema,
  RegisterSchema,
  USER_ROUTES,
} from "@shopverse/shared-types";
import { Router } from "express";

import { requireAuth } from "@/middlewares/auth.js";
import { rateLimit } from "@/middlewares/rate-limit.js";
import { validateBody } from "@/middlewares/validate.js";
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from "@/user.controller.js";

export const userRouter = Router();

userRouter.post(
  USER_ROUTES.register,
  validateBody(RegisterSchema),
  registerController,
);
userRouter.post(
  USER_ROUTES.login,
  // First, so a blocked request costs almost nothing (no bcrypt).
  rateLimit({ name: "login", limit: 5, windowSeconds: 60 }),
  validateBody(LoginSchema),
  loginController,
);
// refresh + logout: web reads the refresh cookie, mobile the JSON body.
userRouter.post(USER_ROUTES.refresh, refreshController);
userRouter.post(USER_ROUTES.logout, logoutController);
userRouter.get(USER_ROUTES.me, requireAuth, meController);
