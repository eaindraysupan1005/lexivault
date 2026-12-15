/**
 * Set a new password for an existing user (there is no "forgot password" page yet).
 *   npx tsx scripts/reset-password.ts someone@example.com              -> generates one and prints it
 *   npx tsx scripts/reset-password.ts someone@example.com "new-pass"   -> sets the one you give
 * Uses DATABASE_URL, so point it at Neon to reset a password on the live site.
 * Also gives a password to accounts made with Google or an email link.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { credentialsSchema, hashPassword } from "../src/lib/password";

async function main() {
  const [emailArg, passwordArg] = process.argv.slice(2);
  if (!emailArg) throw new Error("Usage: npx tsx scripts/reset-password.ts <email> [new-password]");
  const generated = !passwordArg;
  const parsed = credentialsSchema.safeParse({ email: emailArg, password: passwordArg ?? randomBytes(9).toString("base64url") });
  if (!parsed.success) throw new Error("Use a valid email and a password of 8–72 characters.");
  const { email, password } = parsed.data;

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 1 }),
  });
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) throw new Error(`No user with the email ${email}.`);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
    console.log(`Password updated for ${email}.`);
    // Only a generated password is printed; one you typed is already known to you.
    if (generated) console.log(`New password: ${password}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
