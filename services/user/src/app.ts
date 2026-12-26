import { API_PREFIX, USER_ROUTES } from "@shopverse/shared-types";
import cookieParser from "cookie-parser";
import express from "express";
import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import { logger } from "@/infra/logger.js";
import { isMongoReady } from "@/infra/mongo.js";
import { errorHandler, notFoundHandler } from "@/middlewares/error-handler.js";
import { userRouter } from "@/user.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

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

  app.use(`${API_PREFIX}${USER_ROUTES.base}`, userRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
