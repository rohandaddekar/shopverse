import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError, NotFoundError } from "@shopverse/errors";

// Runs when no route matched.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} not found`));
};

// Express knows this is an error handler because it has 4 parameters.
// Every error in the app ends up here → one consistent JSON shape.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // 1. Our own typed errors (expected): send their status + code.
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      },
    });
    return;
  }

  // 2. Broken JSON body from express.json().
  if ((err as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Request body is not valid JSON",
      },
    });
    return;
  }

  // 3. Anything else is a bug: log full details, but never leak them to the client.
  req.log.error({ err }, "Unhandled error");
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
  });
};
