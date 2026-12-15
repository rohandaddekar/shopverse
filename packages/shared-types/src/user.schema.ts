import { z } from "zod";

export const UserRoleSchema = z.enum(["customer", "admin", "seller"]);

// Normalize email before validating: "  Rohan@Mail.com " → "rohan@mail.com"
// min(1) first: an empty field says "required", not "invalid email".
const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .pipe(z.email("Enter a valid email address"));

export const RegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email,
  // bcrypt only uses the first 72 bytes of a password, so cap it.
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters"),
});

export const LoginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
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
