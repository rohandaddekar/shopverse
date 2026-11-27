import express from "express";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { logger } from "./infra/logger.js";
import { isMongoReady } from "./infra/mongo.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";

// A function (not a global app) so tests can create a fresh app each time.
export function createApp() {
  const app = express();

  app.disable("x-powered-by"); // don't advertise "Express" to attackers

  // Request logging + request id (reuse the incoming one, e.g. from the gateway).
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers["x-request-id"];
        const id =
          typeof incoming === "string" && incoming ? incoming : randomUUID();
        res.setHeader("x-request-id", id);
        return id;
      },
    }),
  );

  app.use(express.json({ limit: "100kb" })); // reject huge bodies

  app.get("/health", (_req, res) => {
    const mongoUp = isMongoReady();
    res.status(mongoUp ? 200 : 503).json({
      status: mongoUp ? "ok" : "degraded",
      service: "product-service",
      mongo: mongoUp ? "up" : "down",
    });
  });

  // Product routes are added here in Part B.

  app.use(notFoundHandler); // must be after all routes
  app.use(errorHandler); // must be last

  return app;
}
