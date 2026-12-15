import type { AccessTokenClaims } from "@shopverse/auth-middleware";
import { NotFoundError, UnauthorizedError } from "@shopverse/errors";
import type {
  LoginInput,
  PublicUser,
  RegisterInput,
} from "@shopverse/shared-types";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";

import { env } from "@/config/env.js";
import {
  consumeRefreshToken,
  deleteRefreshToken,
  saveRefreshToken,
} from "@/refresh-token.repository.js";
import {
  createUser,
  findUserById,
  findUserCredentialsByEmail,
} from "@/user.repository.js";

// What login/register/refresh return. The CONTROLLER decides how tokens
// travel (cookies) — the service doesn't know about HTTP.
export type AuthSession = {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Hash of a random string. Used when the email doesn't exist, so a login for an
// unknown email takes as long as a wrong password → attackers can't discover
// which emails are registered by measuring response time.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  randomBytes(16).toString("hex"),
  env.BCRYPT_COST,
);

// Refresh tokens are 256 random bits → SHA-256 is enough (no slow hash needed:
// there's nothing to guess, unlike a human-chosen password).
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function signAccessToken(user: PublicUser): string {
  const claims: Omit<AccessTokenClaims, "sub"> = { role: user.role };

  return jwt.sign(claims, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    algorithm: "HS256",
  });
}

async function startSession(user: PublicUser): Promise<AuthSession> {
  const refreshToken = randomBytes(32).toString("base64url");

  await saveRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
  });

  return { user, accessToken: signAccessToken(user), refreshToken };
}

export async function registerCommand(
  input: RegisterInput,
): Promise<AuthSession> {
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_COST);

  // role is never taken from the request → model default "customer".
  const user = await createUser({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  return startSession(user);
}

export async function loginCommand(input: LoginInput): Promise<AuthSession> {
  const found = await findUserCredentialsByEmail(input.email);

  // Always run bcrypt, even when the user doesn't exist (timing-safe).
  const passwordOk = await bcrypt.compare(
    input.password,
    found?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  // Same message for "no such email" and "wrong password".
  if (!found || !passwordOk) {
    throw new UnauthorizedError("Invalid email or password");
  }

  return startSession(found.user);
}

export async function refreshCommand(
  refreshToken: string | undefined,
): Promise<AuthSession> {
  if (!refreshToken) throw new UnauthorizedError("Refresh token missing");

  // Rotation: the old token is deleted here, a new one is issued below.
  const stored = await consumeRefreshToken(hashToken(refreshToken));

  if (!stored || new Date(stored.expiresAt) <= new Date()) {
    throw new UnauthorizedError("Refresh token invalid or expired");
  }

  // Re-read the user → role changes / deleted users take effect on refresh.
  const user = await findUserById(stored.userId);
  if (!user) throw new UnauthorizedError("User no longer exists");

  return startSession(user);
}

export async function logoutCommand(
  refreshToken: string | undefined,
): Promise<void> {
  if (refreshToken) await deleteRefreshToken(hashToken(refreshToken));
}

export async function getMeCommand(userId: string): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user) throw new NotFoundError("User not found");
  return user;
}
