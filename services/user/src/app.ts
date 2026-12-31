import { API_PREFIX, USER_ROUTES } from "@shopverse/shared-types";
import cookieParser from "cookie-parser";
import express from "express";
import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import { logger } from "@/infra/logger.js";
import { measureHttp, metricsHandler } from "@/infra/metrics.js";
import { isMongoReady } from "@/infra/mongo.js";
import { errorHandler, notFoundHandler } from "@/middlewares/error-handler.js";
import { userRouter } from "@/user.routes.js";

const BASE_PATH = `${API_PREFIX}${USER_ROUTES.base}`;

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

  // Exactly 1 proxy (the gateway) is in front of us: req.ip = the address the
  // gateway saw. Not `true`: that would trust addresses the client made up.
  app.set("trust proxy", 1);

  // Before pino-http: Prometheus calls this every few seconds, and we don't
  // want a log line each time. Not reachable through the gateway.
  app.get("/metrics", metricsHandler);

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

  // Before express.json(), so requests with a broken body are measured too.
  app.use(BASE_PATH, measureHttp);

  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser()); // fills req.cookies (needed for auth cookies)

  app.get("/health", (_req, res) => {
    const mongoUp = isMongoReady();

    res.status(mongoUp ? 200 : 503).json({
      status: mongoUp ? "ok" : "degraded",
      service: "user-service",
      mongo: mongoUp ? "up" : "down",
    });
  });

  app.use(BASE_PATH, userRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
