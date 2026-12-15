// ShopVerse ESLint config (flat config). The repo root's eslint.config.mjs
// calls createConfig(); this package only exists so typescript-eslint gets
// its own TypeScript (see package.json).
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import { importX } from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

const WEB = "apps/web/src";

// One-way imports in the web app (CLAUDE.md section 4):
//   components/config/hooks/lib/store → features → pages → app
// and other code uses a feature only through its index.ts ("@/features/auth",
// never "@/features/auth/components/...").
const deepFeatureImport = {
  group: ["@/features/*/**"],
  message:
    "Import a feature through its public API (@/features/<name>), not its internal files.",
};
const layerRule = (forbidden, why) => ({
  group: forbidden,
  message: `One-way imports: ${why} (CLAUDE.md, frontend structure rules).`,
});

/** @param {{ rootDir: string }} options */
export function createConfig({ rootDir }) {
  return defineConfig([
    globalIgnores(["**/dist", "**/coverage", "**/.turbo"]),

    // ── 1. Every JS/TS file ──────────────────────────────────────────────
    js.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          // Type-aware rules (e.g. no-floating-promises) need the types:
          // each file uses the nearest tsconfig.json.
          projectService: true,
          tsconfigRootDir: rootDir,
        },
      },
      rules: {
        // `onSubmit={handleSubmit(onSubmit)}` passes an async function where
        // React expects a void one. That's fine for event handlers.
        "@typescript-eslint/no-misused-promises": [
          "error",
          { checksVoidReturn: { attributes: false } },
        ],
        // `_unused` is an intentional "I know it's unused".
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
      },
    },
    // Plain JS config files are not part of any tsconfig: no type info.
    {
      files: ["**/*.{js,mjs,cjs}"],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: globals.node },
    },

    // ── 2. Import groups (autofix) ───────────────────────────────────────
    // far → near: packages, then "@/..." app aliases, then relative.
    // Blank line between groups; the order inside a group is the tool's job.
    {
      plugins: { "import-x": importX },
      rules: {
        "import-x/order": [
          "error",
          {
            groups: [
              ["builtin", "external"], // node:*, npm and workspace packages
              "internal", // @/...
              ["parent", "sibling", "index"], // ./ and ../
            ],
            pathGroups: [
              // Workspace packages are "packages" for us, like react or zod.
              { pattern: "@shopverse/**", group: "external" },
              // "@/..." is our src/ alias.
              { pattern: "@/**", group: "internal" },
            ],
            pathGroupsExcludedImportTypes: ["builtin"],
            "newlines-between": "always",
            alphabetize: { order: "asc", caseInsensitive: true },
          },
        ],
        "import-x/no-duplicates": "error",
        "import-x/first": "error",
        "import-x/newline-after-import": "error",
      },
    },

    // ── 3. Backend + shared packages + scripts (Node) ────────────────────
    {
      files: ["services/**", "packages/**", "scripts/**"],
      languageOptions: { globals: globals.node },
    },

    // Tests: supertest's res.body is `any` (JSON from the network), and
    // asserting on it IS the test → the "unsafe any" rules only add noise here.
    {
      files: ["**/tests/**/*.ts", "**/*.test.{ts,tsx}"],
      rules: {
        "@typescript-eslint/no-unsafe-argument": "off",
        "@typescript-eslint/no-unsafe-assignment": "off",
        "@typescript-eslint/no-unsafe-call": "off",
        "@typescript-eslint/no-unsafe-member-access": "off",
      },
    },

    // ── 4. Web app (browser + React) ─────────────────────────────────────
    {
      files: ["apps/web/**/*.{ts,tsx}"],
      extends: [
        reactHooks.configs.flat["recommended-latest"],
        reactRefresh.configs.vite,
      ],
      languageOptions: { globals: globals.browser },
    },
    // shadcn components export helpers (e.g. buttonVariants) next to the
    // component; that only affects Fast Refresh, so allow it there.
    {
      files: [`${WEB}/components/ui/**`],
      rules: { "react-refresh/only-export-components": "off" },
    },

    // ── 5. Web app boundaries (one-way imports) ──────────────────────────
    {
      files: [`${WEB}/{components,config,hooks,lib,store}/**`],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              layerRule(
                ["@/features", "@/features/**", "@/pages/**", "@/app/**"],
                "shared code must not import features, pages or app",
              ),
            ],
          },
        ],
      },
    },
    {
      files: [`${WEB}/features/**`],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              layerRule(
                ["@/pages/**", "@/app/**"],
                "features must not import pages or app",
              ),
              deepFeatureImport,
            ],
          },
        ],
      },
    },
    {
      files: [`${WEB}/pages/**`],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              layerRule(["@/app/**"], "pages must not import app"),
              deepFeatureImport,
            ],
          },
        ],
      },
    },
    {
      files: [`${WEB}/app/**`],
      rules: {
        "no-restricted-imports": ["error", { patterns: [deepFeatureImport] }],
      },
    },

    // ── 6. Last: turn off every rule that fights Prettier ────────────────
    prettier,
  ]);
}
