import { z } from "zod";

// Every env variable the service needs, with types and defaults.
// z.coerce converts the string "4002" from process.env into the number 4002.
const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4002),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  MONGO_URI: z
    .string()
    .startsWith("mongodb", "MONGO_URI must be a MongoDB URI"),
  REDIS_URL: z.string().startsWith("redis", "REDIS_URL must be a Redis URL"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
});

const parsed = EnvSchema.safeParse(process.env);

// Fail fast: crash at startup with a clear message,
// instead of crashing later on the first request.
if (!parsed.success) {
  console.error(
    "❌ Invalid environment variables:\n" + z.prettifyError(parsed.error),
  );
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
