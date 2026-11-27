import { z } from "zod";

export const UserRoleSchema = z.enum(["customer", "admin", "seller"]);

// Normalize email before validating: "  Rohan@Mail.com " → "rohan@mail.com"
const email = z.string().trim().toLowerCase().pipe(z.email());

export const RegisterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  // bcrypt only uses the first 72 bytes of a password, so cap it.
  password: z.string().min(8).max(72),
});

export const LoginSchema = z.object({
  email,
  password: z.string().min(1),
});

// Safe to send to the browser. NEVER includes passwordHash.
export const PublicUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: UserRoleSchema,
});

export type UserRole = z.infer<typeof UserRoleSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type PublicUser = z.infer<typeof PublicUserSchema>;
