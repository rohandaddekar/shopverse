// The whole repo is linted from here: `pnpm lint` / `pnpm lint:fix`.
// The rules live in packages/eslint-config (see its index.js).
import { createConfig } from "@shopverse/eslint-config";

export default createConfig({ rootDir: import.meta.dirname });
