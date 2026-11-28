import { z } from "zod";

// Client-side validation for the auth forms. Better Auth re-validates on the
// server (password length limits mirror src/lib/auth/index.ts).
const email = z
  .string()
  .trim() // autofill and paste often add stray whitespace
  .min(1, "Enter your email address.")
  .pipe(z.email("Enter a valid email address, like name@example.com.").max(254, "Use 254 characters or fewer."));

export const MIN_PASSWORD_LENGTH = 8;

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100, "Use 100 characters or fewer."),
  email,
  password: z
    .string()
    .min(1, "Create a password.")
    .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(128, "Use 128 characters or fewer."),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export type AuthField = "name" | "email" | "password";
export type FieldErrors = Partial<Record<AuthField, string[]>>;
