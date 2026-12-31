// Shared by every service AND by @shopverse/auth-middleware, so all of them
// throw the same classes and every error handler recognises them.

import type { FieldError } from "@shopverse/shared-types";

// Base class: every "expected" error carries an HTTP status + a machine-readable code.
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: FieldError[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: FieldError[],
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request", details?: FieldError[]) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

// 401: "I don't know who you are" (no token, bad token, expired token).
export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHORIZED", message);
  }
}

// 403: "I know who you are, but you're not allowed to do this."
export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do this") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(404, "NOT_FOUND", message);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists") {
    super(409, "CONFLICT", message);
  }
}

// 429: "slow down", the client sent too many requests in a short time.
export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests, try again later") {
    super(429, "TOO_MANY_REQUESTS", message);
  }
}
