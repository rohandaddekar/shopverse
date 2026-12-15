import { ForbiddenError, UnauthorizedError } from "@shopverse/errors";
import { UserRoleSchema, type UserRole } from "@shopverse/shared-types";
import type { Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

// Cookie names: user-service SETS them, every service READS the access one.
export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";

// What user-service puts inside the access token ("claims").
// sub = "subject" = the user id (a standard JWT claim).
export const AccessTokenClaimsSchema = z.object({
  sub: z.string(),
  role: UserRoleSchema,
});
export type AccessTokenClaims = z.infer<typeof AccessTokenClaimsSchema>;

// What a request handler gets after requireAuth.
export type AuthUser = { userId: string; role: UserRole };

// Cookie first (browser), then "Authorization: Bearer" (scripts, k6, service-to-service).
// NOTE: the service must use cookie-parser, otherwise req.cookies is undefined → always 401.
function readAccessToken(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const fromCookie = cookies?.[ACCESS_TOKEN_COOKIE];

  if (typeof fromCookie === "string" && fromCookie) return fromCookie;

  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice("Bearer ".length);

  return undefined;
}

// Explicit public shape of what the factory returns (needed for .d.ts output).
export type AuthMiddleware = {
  requireAuth: RequestHandler;
  requireRole: (...roles: UserRole[]) => RequestHandler;
};

// Factory: each service passes its own validated secret from its env.
export function createAuthMiddleware(options: {
  accessTokenSecret: string;
}): AuthMiddleware {
  const requireAuth: RequestHandler = (req, res, next) => {
    const token = readAccessToken(req);
    if (!token) throw new UnauthorizedError("Authentication required");

    let decoded: unknown;
    try {
      // Pin the algorithm: never let the token itself choose how it's verified.
      decoded = jwt.verify(token, options.accessTokenSecret, {
        algorithms: ["HS256"],
      });
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }

    // Signature is valid — still check the shape before trusting it.
    const claims = AccessTokenClaimsSchema.safeParse(decoded);
    if (!claims.success) throw new UnauthorizedError("Invalid token");

    const auth: AuthUser = { userId: claims.data.sub, role: claims.data.role };
    res.locals.auth = auth;
    next();
  };

  // Use AFTER requireAuth: requireAuth, requireRole("admin")
  function requireRole(...roles: UserRole[]): RequestHandler {
    return (_req, res, next) => {
      const auth = getAuth(res);
      if (!roles.includes(auth.role)) throw new ForbiddenError();
      next();
    };
  }

  return { requireAuth, requireRole };
}

// Typed access to the logged-in user inside controllers.
export function getAuth(res: Response): AuthUser {
  const auth = res.locals.auth as AuthUser | undefined;
  if (!auth) throw new UnauthorizedError("Authentication required");
  return auth;
}
