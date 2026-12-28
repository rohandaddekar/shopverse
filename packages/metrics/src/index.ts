import type { RequestHandler } from "express";
import { collectDefaultMetrics, Histogram, Registry } from "prom-client";

export interface Metrics {
  /** Measures every request below the path it is mounted on. */
  measureHttp: RequestHandler;
  /** Answers GET /metrics with the current numbers as plain text. */
  metricsHandler: RequestHandler;
  /** Records how long one database command (find, insert, ...) took. */
  recordDbCommand: (command: string, seconds: number) => void;
}

// Upper limits in seconds. Each measurement is counted in every bucket it
// fits in; Prometheus calculates p95 from these counts.
const DURATION_BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

// Shared, because every service must use the SAME metric names and labels:
// then one Grafana chart works for all of them.
export function createMetrics(): Metrics {
  // Holds all metrics of this process, in memory. A restart starts at 0.
  const registry = new Registry();

  // Node's own numbers: CPU, memory, event loop lag, garbage collection.
  collectDefaultMetrics({ register: registry });

  const httpDuration = new Histogram({
    name: "http_request_duration_seconds",
    help: "Time from receiving a request to sending the response",
    labelNames: ["method", "route", "status_code"],
    buckets: DURATION_BUCKETS,
    registers: [registry],
  });

  const dbDuration = new Histogram({
    name: "db_command_duration_seconds",
    help: "Time from sending a command to the database to its answer",
    labelNames: ["command"],
    buckets: DURATION_BUCKETS,
    registers: [registry],
  });

  const measureHttp: RequestHandler = (req, res, next) => {
    // The mount path, e.g. "/api/products". Read it now: Express resets
    // req.baseUrl when an error leaves the router.
    const basePath = req.baseUrl;
    const stopTimer = httpDuration.startTimer();

    // "finish" = the whole response was sent. Only now do we know the
    // status code and which route matched.
    res.on("finish", () => {
      // The pattern "/:id", never the real URL: each label value is a new
      // time series, so 10,000 product ids would be 10,000 series.
      const route = req.route as { path: string } | undefined;

      stopTimer({
        method: req.method,
        route: route
          ? `${basePath}${route.path}`.replace(/\/$/, "")
          : "unmatched",
        status_code: res.statusCode,
      });
    });

    next();
  };

  const metricsHandler: RequestHandler = async (_req, res) => {
    const body = await registry.metrics();
    res.set("Content-Type", registry.contentType).send(body);
  };

  const recordDbCommand = (command: string, seconds: number): void => {
    dbDuration.observe({ command }, seconds);
  };

  return { measureHttp, metricsHandler, recordDbCommand };
}
