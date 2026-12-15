import { ACCESS_TOKEN_COOKIE } from "@shopverse/auth-middleware";
import type { UserRole } from "@shopverse/shared-types";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";

// Signs a token exactly like user-service does (HS256, sub = userId, role),
// with the secret from setup-env.ts. No user-service needed in these tests.
export function authCookie(role: UserRole): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) throw new Error("JWT_ACCESS_SECRET is not set");

  const token = jwt.sign({ role }, secret, {
    subject: new Types.ObjectId().toString(),
    expiresIn: 60,
    algorithm: "HS256",
  });

  return `${ACCESS_TOKEN_COOKIE}=${token}`;
}
