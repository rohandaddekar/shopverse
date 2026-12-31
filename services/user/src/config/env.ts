import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4001),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  MONGO_URI: z
    .string()
    .startsWith("mongodb", "MONGO_URI must be a MongoDB URI"),
  REDIS_URL: z.string().startsWith("redis", "REDIS_URL must be a Redis URL"),
  // HS256 secret. Short secrets can be brute-forced offline from any token.
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  // Each +1 doubles hashing time. 12 ≈ 200-300ms. Tests can lower it.
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "❌ Invalid environment variables:\n" + z.prettifyError(parsed.error),
  );
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
