import listProducts from "./products-list.js";

// Same requests as products-list.js, but the number of users goes up in
// steps, so you can watch the limit appear in Grafana. About 2 minutes:
//   pnpm load:ramp
//
// No thresholds: this test looks for the limit, it can't pass or fail.

const STEPS = [1, 10, 50, 100];

export const options = {
  // Per step: 5s to add the users, then 25s with that many users.
  stages: STEPS.flatMap((users) => [
    { duration: "5s", target: users },
    { duration: "25s", target: users },
  ]),
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
};

export default listProducts;
