// Display helpers shared by every feature. Pure functions, no React.
// Duplicated from web on purpose (see "UI is never shared" in CLAUDE.md).

// One formatter instance, reused (creating Intl objects is relatively slow).
// Hermes (the JS engine on the phone) ships Intl, so this works like on web.
const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

// The API sends money as integer paise (49900). We only divide by 100
// at the very last moment, for display: 49900 → "₹499.00".
export function formatPrice(paise: number): string {
  return inrFormatter.format(paise / 100);
}
