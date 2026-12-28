import { check } from "k6";
import http from "k6/http";

// Load test for ONE product, to compare with the list: same gateway, same
// service, but a very cheap database query. Run from the repo root:
//   pnpm load:product-detail                (defaults: 50 users, 20 seconds)
//   pnpm load:product-detail --vus 100

const BASE_URL = __ENV.BASE_URL || "http://gateway";

export const options = {
  vus: 50,
  duration: "20s",
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
};

// Runs once before the test. The return value is passed to every user.
export function setup() {
  const res = http.get(`${BASE_URL}/api/products?limit=1`);
  return { productId: res.json("data.0.id") };
}

export default function ({ productId }) {
  const res = http.get(`${BASE_URL}/api/products/${productId}`, {
    tags: { name: "GET /api/products/:id" },
  });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "is the right product": (r) => r.json("data.id") === productId,
  });
}
