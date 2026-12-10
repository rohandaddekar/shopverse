import type { RequestHandler } from "express";
import type { ZodError, ZodType } from "zod";
import type { FieldError } from "@shopverse/shared-types";
import { ValidationError } from "@shopverse/errors";

// Zod issues are big and Zod-specific ({ origin, code, format, pattern,
// path: ["address", "pincode"], ... }). Clients only need "which field,
// what's wrong", and must not depend on our validation library.
function toFieldErrors(error: ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    // ["address", "pincode"] → "address.pincode"; [] → "" (the whole input).
    // String() because a path segment may be a number (array index).
    field: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      throw new ValidationError(
        "Invalid request body",
        toFieldErrors(result.error),
      );
    }

    res.locals.validatedBody = result.data;
    next();
  };
}

export function validateParams<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.params);

    if (!result.success) {
      throw new ValidationError(
        "Invalid request parameters",
        toFieldErrors(result.error),
      );
    }

    res.locals.validatedParams = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      throw new ValidationError(
        "Invalid query parameters",
        toFieldErrors(result.error),
      );
    }

    res.locals.validatedQuery = result.data;
    next();
  };
}
