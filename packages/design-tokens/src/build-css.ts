// Runs after `tsc` (package.json "build"): turns tokens.ts into CSS files in
// dist/, which web and mobile import:
//   theme.css           → web values: :root (light) + .dark (class toggle)
//   theme.native.css    → mobile values: :root (light) + dark inside
//                         @media (prefers-color-scheme: dark)
//   tailwind.css        → imports theme.css + maps every variable to a
//                         Tailwind token (--primary → bg-primary, ...)
//   tailwind.native.css → the same mapping, importing theme.native.css
//
// Why two flavours: on native there is no <html> element to put a "dark"
// class on, so react-native-css ignores `.dark {}` as variables; it only
// switches :root variables through the prefers-color-scheme media query,
// which follows the phone's setting (Appearance API).
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { colors, radius } from "./tokens.js";

const HEADER =
  "/* Generated from @shopverse/design-tokens src/tokens.ts. Do not edit. */";

function toDeclarations(vars: Record<string, string>, indent = "  "): string {
  return Object.entries(vars)
    .map(([name, value]) => `${indent}--${name}: ${value};`)
    .join("\n");
}

const lightBlock = [
  ":root {",
  toDeclarations({ ...colors.light, radius }),
  "}",
];

const themeCss = [
  HEADER,
  "",
  ...lightBlock,
  "",
  ".dark {",
  toDeclarations(colors.dark),
  "}",
  "",
].join("\n");

const themeNativeCss = [
  HEADER,
  "",
  ...lightBlock,
  "",
  "@media (prefers-color-scheme: dark) {",
  "  :root {",
  toDeclarations(colors.dark, "    "),
  "  }",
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

function toTailwindCss(themeFile: string): string {
  return [
    HEADER,
    "",
    `@import "./${themeFile}";`,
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
}

// import.meta.dirname = the folder of this compiled file = dist/
for (const [file, css] of [
  ["theme.css", themeCss],
  ["theme.native.css", themeNativeCss],
  ["tailwind.css", toTailwindCss("theme.css")],
  ["tailwind.native.css", toTailwindCss("theme.native.css")],
] as const) {
  const outFile = join(import.meta.dirname, file);
  writeFileSync(outFile, css);
  console.log(`design-tokens: wrote ${outFile}`);
}
