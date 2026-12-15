import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";

// Reuse user-service's model (same pattern as seed-products).
import { UserModel } from "../../services/user/src/user.model.js";

// Nobody can register as admin via the API (role is never taken from input).
// Admins are bootstrapped by this script — like real systems do.
const EnvSchema = z.object({
  USERS_MONGO_URI: z
    .string()
    .startsWith("mongodb", "USERS_MONGO_URI must be a MongoDB URI"),
  ADMIN_NAME: z.string().trim().min(2).default("Admin"),
  ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  ADMIN_PASSWORD: z.string().min(12).max(72),
});

const envResult = EnvSchema.safeParse(process.env);
if (!envResult.success) {
  console.error("❌ Invalid env:\n" + z.prettifyError(envResult.error));
  process.exit(1);
}
const env = envResult.data;

async function main() {
  await mongoose.connect(env.USERS_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  await UserModel.init();

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);

  // Upsert: create the admin, or promote + reset password if the email exists.
  // Safe to re-run, and deletes nothing.
  await UserModel.updateOne(
    { email: env.ADMIN_EMAIL },
    { $set: { name: env.ADMIN_NAME, passwordHash, role: "admin" } },
    { upsert: true, runValidators: true },
  );

  console.log(`✅ Admin ready: ${env.ADMIN_EMAIL}`);
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
