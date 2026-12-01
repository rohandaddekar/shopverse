import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { ValidationError } from "@shopverse/errors";

export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      throw new ValidationError("Invalid request body", result.error.issues);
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
        result.error.issues,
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
        result.error.issues,
      );
    }

    res.locals.validatedQuery = result.data;
    next();
  };
}
