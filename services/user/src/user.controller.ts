import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  getAuth,
} from "@shopverse/auth-middleware";
import {
  API_PREFIX,
  CLIENT_HEADER,
  MOBILE_CLIENT,
  RefreshTokenBodySchema,
  USER_ROUTES,
  type ItemResponse,
  type LoginInput,
  type MobileAuthSession,
  type PublicUser,
  type RegisterInput,
} from "@shopverse/shared-types";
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
const REFRESH_COOKIE_PATH = `${API_PREFIX}${USER_ROUTES.base}`;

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

// "X-Client: mobile" → the native app (tokens in the JSON body).
// Anything else → the browser (tokens in httpOnly cookies).
function isMobileClient(req: Request): boolean {
  return req.get(CLIENT_HEADER) === MOBILE_CLIENT;
}

// Each client reads its refresh token from exactly ONE place. A mobile
// request must never fall back to the cookie: otherwise an XSS script in
// the web app could send "X-Client: mobile" and swap the httpOnly cookie
// for tokens it can read.
function readRefreshToken(req: Request): string | undefined {
  if (isMobileClient(req)) {
    const parsed = RefreshTokenBodySchema.safeParse(req.body);
    return parsed.success ? parsed.data.refreshToken : undefined;
  }

  const value: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE];
  return typeof value === "string" && value ? value : undefined;
}

// The one place that decides how a new session travels to the client.
function sendSession(
  req: Request,
  res: Response,
  status: number,
  session: AuthSession,
): void {
  if (isMobileClient(req)) {
    const body: ItemResponse<MobileAuthSession> = {
      data: {
        user: session.user,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      },
    };
    res.status(status).json(body);
    return;
  }

  setAuthCookies(res, session);
  const body: ItemResponse<PublicUser> = { data: session.user }; // no tokens
  res.status(status).json(body);
}

export const registerController: RequestHandler = async (req, res) => {
  const input = res.locals.validatedBody as RegisterInput;
  const session = await registerCommand(input);

  sendSession(req, res, 201, session);
};

export const loginController: RequestHandler = async (req, res) => {
  const input = res.locals.validatedBody as LoginInput;
  const session = await loginCommand(input);

  sendSession(req, res, 200, session);
};

export const refreshController: RequestHandler = async (req, res) => {
  const session = await refreshCommand(readRefreshToken(req));

  sendSession(req, res, 200, session);
};

export const logoutController: RequestHandler = async (req, res) => {
  await logoutCommand(readRefreshToken(req));

  // A mobile app deletes its own stored tokens; only browsers have cookies.
  if (!isMobileClient(req)) clearAuthCookies(res);
  res.status(204).send();
};

export const meController: RequestHandler = async (_req, res) => {
  const { userId } = getAuth(res);
  const user = await getMeCommand(userId);

  res.status(200).json({ data: user });
};
