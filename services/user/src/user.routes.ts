import { LoginSchema, RegisterSchema } from "@shopverse/shared-types";
import { Router } from "express";

import { requireAuth } from "@/middlewares/auth.js";
import { validateBody } from "@/middlewares/validate.js";
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from "@/user.controller.js";

export const userRouter = Router();

userRouter.post("/register", validateBody(RegisterSchema), registerController);
userRouter.post("/login", validateBody(LoginSchema), loginController);
// refresh + logout: web reads the refresh cookie, mobile the JSON body.
userRouter.post("/refresh", refreshController);
userRouter.post("/logout", logoutController);
userRouter.get("/me", requireAuth, meController);
