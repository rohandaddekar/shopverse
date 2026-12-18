// Display-only: "how many % off" for a badge (same as web). The division
// produces a float, rounded to a whole percent, so NEVER use the result for
// money maths (prices stay integer paise everywhere).
// e.g. price 249900, mrp 299900 → (50000 / 299900) * 100 = 16.67… → 17
export function discountPercent(price: number, mrp: number): number {
  return mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
}
