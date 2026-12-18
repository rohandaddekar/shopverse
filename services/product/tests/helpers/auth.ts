import { ACCESS_TOKEN_COOKIE } from "@shopverse/auth-middleware";
import type { UserRole } from "@shopverse/shared-types";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";

// Signs a token exactly like user-service does (HS256, sub = userId, role),
// with the secret from setup-env.ts. No user-service needed in these tests.
function signAccessToken(role: UserRole): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) throw new Error("JWT_ACCESS_SECRET is not set");

  return jwt.sign({ role }, secret, {
    subject: new Types.ObjectId().toString(),
    expiresIn: 60,
    algorithm: "HS256",
  });
}

// How the web app sends it: the httpOnly cookie (value for a "Cookie" header).
export function authCookie(role: UserRole): string {
  return `${ACCESS_TOKEN_COOKIE}=${signAccessToken(role)}`;
}

// How the mobile app sends it (value for an "Authorization" header).
export function authBearer(role: UserRole): string {
  return `Bearer ${signAccessToken(role)}`;
}
