// Runs after `tsc` (package.json "build"): turns tokens.ts into
// dist/theme.css, the CSS variables that web and mobile import.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { colors, radius } from "./tokens.js";

function toDeclarations(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join("\n");
}

const css = [
  "/* Generated from @shopverse/design-tokens src/tokens.ts. Do not edit. */",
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

// import.meta.dirname = the folder of this compiled file = dist/
const outFile = join(import.meta.dirname, "theme.css");
writeFileSync(outFile, css);
console.log(`design-tokens: wrote ${outFile}`);
