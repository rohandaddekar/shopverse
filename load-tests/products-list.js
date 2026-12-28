import { check } from "k6";
import http from "k6/http";

// Load test for the product list. Run from the repo root:
//   pnpm load:products                (defaults: 10 users, 20 seconds)
//   pnpm load:products --vus 50       (change only what you need)
//
// This file runs in k6 (a Go program), NOT in Node: no npm packages, no
// process.env. k6 has its own modules ("k6/http") and __ENV.
// VU = virtual user: runs the default function below in a loop, one request
// after the other, until the time is up.

const BASE_URL = __ENV.BASE_URL || "http://gateway";
const PAGE_SIZE = 24; // same as the web app
const MAX_PAGE = 50; // people rarely go deeper

export const options = {
  // Defaults. Flags win over them: pnpm load:products --vus 50 --duration 30s
  vus: 10,
  duration: "20s",
  // The columns of the result table. p(95) = 95% of the requests were
  // faster than this.
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
  // Our goal. k6 marks a missed one with ✗ and exits with an error.
  thresholds: {
    http_req_failed: ["rate<0.01"], // less than 1% errors
    http_req_duration: ["p(95)<500"], // milliseconds
  },
};

export default function () {
  const page = Math.floor(Math.random() * MAX_PAGE) + 1;

  const res = http.get(
    `${BASE_URL}/api/products?page=${page}&limit=${PAGE_SIZE}`,
    // Report all pages as ONE endpoint, not as 50 different URLs.
    { tags: { name: "GET /api/products" } },
  );

  // A fast answer is worthless if it's the wrong one.
  check(res, {
    "status is 200": (r) => r.status === 200,
    "has a full page of products": (r) => r.json("data.#") === PAGE_SIZE,
  });
}
