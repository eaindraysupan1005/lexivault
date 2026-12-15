import bcrypt from "bcryptjs";
import { z } from "zod";

/**
 * Email + password as typed on the sign-in and sign-up forms. bcrypt only reads the first 72 bytes, so longer
 * passwords are refused rather than silently cut. Bytes, not characters: a Thai character is 3 bytes.
 */
export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(8)
    .refine((p) => new TextEncoder().encode(p).length <= 72, "Password is too long"),
});

export type Credentials = z.infer<typeof credentialsSchema>;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

/** False for users without a password (Google or email-link accounts). */
export async function verifyPassword(plain: string, hash: string | null | undefined): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(plain, hash);
}
