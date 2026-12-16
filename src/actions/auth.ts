"use server";
import { AuthError, CredentialsSignin } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { prisma } from "@/lib/db";
import { credentialsSchema, hashPassword } from "@/lib/password";
import { clientIp, isLimited, LIMITS, recordHit } from "@/lib/rate-limit";

/** Sign in with email + password; on failure go back to `errorPath` with ?error=<Auth.js error type>. */
async function passwordSignIn(email: string, password: string, errorPath: string) {
  let error: string | undefined;
  try {
    await signIn("password", { email, password, redirectTo: "/app" });
  } catch (e) {
    // A successful signIn throws Next's redirect, which must propagate.
    if (!(e instanceof AuthError)) throw e;
    error = e.type;
    // e.g. rate_limited; "credentials" is the plain wrong-password case.
    if (e instanceof CredentialsSignin && e.code && e.code !== "credentials") error += `&code=${e.code}`;
  }
  // redirect() throws, so it stays outside the try (Next.js docs).
  if (error) redirect(`${errorPath}?error=${error}`);
}

export async function signInWithPassword(formData: FormData) {
  await passwordSignIn(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""), "/signin");
}

export async function signUpWithPassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) redirect("/signup?error=mismatch");
  const parsed = credentialsSchema.safeParse({ email: formData.get("email") ?? "", password });
  if (!parsed.success) redirect("/signup?error=invalid");
  const { email } = parsed.data;

  // Never attach a password to an existing account (e.g. one made with Google): that would let anyone claim it.
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) redirect("/signup?error=exists");

  const ipKey = `signup-ip:${clientIp(await headers())}`;
  if (await isLimited(ipKey, LIMITS.signupIp)) redirect("/signup?error=ratelimited");
  await recordHit(ipKey);
  let created = false;
  try {
    await prisma.user.create({ data: { email, passwordHash: await hashPassword(password) } });
    created = true;
  } catch (e) {
    // Two sign-ups with the same email at once: the unique index catches the second.
    if ((e as { code?: string }).code !== "P2002") throw e;
  }
  if (!created) redirect("/signup?error=exists");
  await passwordSignIn(email, password, "/signin");
}
