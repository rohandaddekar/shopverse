// Runs after `tsc` (package.json "build"): turns tokens.ts into two CSS files
// in dist/, which web and mobile import:
//   theme.css    → the values: CSS variables for :root (light) and .dark
//   tailwind.css → imports theme.css + maps every variable to a Tailwind
//                  token (--primary → bg-primary, text-primary, ...)
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { colors, radius } from "./tokens.js";

const HEADER =
  "/* Generated from @shopverse/design-tokens src/tokens.ts. Do not edit. */";

function toDeclarations(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join("\n");
}

const themeCss = [
  HEADER,
  "",
  ":root {",
  toDeclarations({ ...colors.light, radius }),
  "}",
  "",
  ".dark {",
  toDeclarations(colors.dark),
  "}",
  "",
].join("\n");

// `inline`: Tailwind uses var(--primary) itself (not a copy of its value),
// so switching light/dark only changes the variable.
const radiusScale = {
  sm: "calc(var(--radius) * 0.6)",
  md: "calc(var(--radius) * 0.8)",
  lg: "var(--radius)",
  xl: "calc(var(--radius) * 1.4)",
  "2xl": "calc(var(--radius) * 1.8)",
  "3xl": "calc(var(--radius) * 2.2)",
  "4xl": "calc(var(--radius) * 2.6)",
};

const tailwindCss = [
  HEADER,
  "",
  '@import "./theme.css";',
  "",
  "@theme inline {",
  ...Object.keys(colors.light).map(
    (name) => `  --color-${name}: var(--${name});`,
  ),
  ...Object.entries(radiusScale).map(
    ([size, value]) => `  --radius-${size}: ${value};`,
  ),
  "}",
  "",
].join("\n");

// import.meta.dirname = the folder of this compiled file = dist/
for (const [file, css] of [
  ["theme.css", themeCss],
  ["tailwind.css", tailwindCss],
] as const) {
  const outFile = join(import.meta.dirname, file);
  writeFileSync(outFile, css);
  console.log(`design-tokens: wrote ${outFile}`);
}
