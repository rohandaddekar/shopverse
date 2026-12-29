import {
  API_PREFIX,
  CATEGORY_ROUTES,
  PRODUCT_ROUTES,
} from "@shopverse/shared-types";
import cookieParser from "cookie-parser";
import express from "express";
import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import { categoryRouter } from "@/category.routes.js";
import { logger } from "@/infra/logger.js";
import { measureHttp, metricsHandler } from "@/infra/metrics.js";
import { isMongoReady } from "@/infra/mongo.js";
import { errorHandler, notFoundHandler } from "@/middlewares/error-handler.js";
import { productRouter } from "@/product.routes.js";

const BASE_PATH = `${API_PREFIX}${PRODUCT_ROUTES.base}`;
const CATEGORIES_PATH = `${API_PREFIX}${CATEGORY_ROUTES.base}`;

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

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
  app.use([BASE_PATH, CATEGORIES_PATH], measureHttp);

  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    const mongoUp = isMongoReady();

    res.status(mongoUp ? 200 : 503).json({
      status: mongoUp ? "ok" : "degraded",
      service: "product-service",
      mongo: mongoUp ? "up" : "down",
    });
  });

  app.use(BASE_PATH, productRouter);
  app.use(CATEGORIES_PATH, categoryRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
