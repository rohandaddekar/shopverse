import { AppError, NotFoundError } from "@shopverse/errors";
import type { ApiErrorBody } from "@shopverse/shared-types";
import type {
  ErrorRequestHandler,
  Request,
  RequestHandler,
  Response,
} from "express";

// Everything in the error body except requestId, which sendError adds.
type ErrorInfo = Omit<ApiErrorBody["error"], "requestId">;

// The ONLY place that writes an error response, so every error has the
// same shape, including the request id (pino-http's req.id: the gateway's
// X-Request-Id, or a new UUID when called directly). The same id is in
// every log line of this request, so a user can report "requestId: abc"
// and we find the exact logs.
function sendError(
  req: Request,
  res: Response,
  status: number,
  error: ErrorInfo,
): void {
  const body: ApiErrorBody = {
    error: {
      ...error,
      requestId: typeof req.id === "string" ? req.id : JSON.stringify(req.id),
    },
  };
  res.status(status).json(body);
}

// Runs when no route matched.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} not found`));
};

// Express knows this is an error handler because it has 4 parameters.
// Every error in the app ends up here → one consistent JSON shape.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // 1. Our own typed errors (expected): send their status + code.
  if (err instanceof AppError) {
    sendError(req, res, err.statusCode, {
      code: err.code,
      message: err.message,
      ...(err.details !== undefined && { details: err.details }),
    });
    return;
  }

  // 2. Broken JSON body from express.json().
  if ((err as { type?: string }).type === "entity.parse.failed") {
    sendError(req, res, 400, {
      code: "INVALID_JSON",
      message: "Request body is not valid JSON",
    });
    return;
  }

  // 3. Anything else is a bug: log full details, but never leak them to the client.
  req.log.error({ err }, "Unhandled error");
  sendError(req, res, 500, {
    code: "INTERNAL_ERROR",
    message: "Something went wrong",
  });
};
