import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  getAuth,
} from "@shopverse/auth-middleware";
import type { LoginInput, RegisterInput } from "@shopverse/shared-types";
import type { CookieOptions, Request, RequestHandler, Response } from "express";

import { env } from "@/config/env.js";
import {
  type AuthSession,
  getMeCommand,
  loginCommand,
  logoutCommand,
  refreshCommand,
  registerCommand,
} from "@/user.service.js";

// httpOnly  → JavaScript can't read it (XSS can't steal it)
// sameSite  → browser won't attach it to requests from other sites (CSRF)
// secure    → HTTPS only (off locally, because localhost is plain HTTP)
const baseCookie: CookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: env.NODE_ENV === "production",
};

// Refresh cookie only travels to user-service, never to other services.
const REFRESH_COOKIE_PATH = "/api/users";

function setAuthCookies(res: Response, session: AuthSession): void {
  res.cookie(ACCESS_TOKEN_COOKIE, session.accessToken, {
    ...baseCookie,
    path: "/",
    maxAge: env.ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie(REFRESH_TOKEN_COOKIE, session.refreshToken, {
    ...baseCookie,
    path: REFRESH_COOKIE_PATH,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

// Must use the same path, or the browser treats it as a different cookie.
function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE, { ...baseCookie, path: "/" });
  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    ...baseCookie,
    path: REFRESH_COOKIE_PATH,
  });
}

function readRefreshCookie(req: Request): string | undefined {
  const value: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE];
  return typeof value === "string" && value ? value : undefined;
}

export const registerController: RequestHandler = async (_req, res) => {
  const input = res.locals.validatedBody as RegisterInput;
  const session = await registerCommand(input);

  setAuthCookies(res, session);
  res.status(201).json({ data: session.user }); // tokens are NOT in the body
};

export const loginController: RequestHandler = async (_req, res) => {
  const input = res.locals.validatedBody as LoginInput;
  const session = await loginCommand(input);

  setAuthCookies(res, session);
  res.status(200).json({ data: session.user });
};

export const refreshController: RequestHandler = async (req, res) => {
  const session = await refreshCommand(readRefreshCookie(req));

  setAuthCookies(res, session);
  res.status(200).json({ data: session.user });
};

export const logoutController: RequestHandler = async (req, res) => {
  await logoutCommand(readRefreshCookie(req));

  clearAuthCookies(res);
  res.status(204).send();
};

export const meController: RequestHandler = async (_req, res) => {
  const { userId } = getAuth(res);
  const user = await getMeCommand(userId);

  res.status(200).json({ data: user });
};
