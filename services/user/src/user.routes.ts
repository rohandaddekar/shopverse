import { Router } from "express";
import { LoginSchema, RegisterSchema } from "@shopverse/shared-types";
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from "@/user.controller.js";
import { validateBody } from "@/middlewares/validate.js";
import { requireAuth } from "@/middlewares/auth.js";

export const userRouter = Router();

userRouter.post("/register", validateBody(RegisterSchema), registerController);
userRouter.post("/login", validateBody(LoginSchema), loginController);
userRouter.post("/refresh", refreshController); // reads the refresh cookie
userRouter.post("/logout", logoutController);
userRouter.get("/me", requireAuth, meController);
