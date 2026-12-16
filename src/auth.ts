import NextAuth, { CredentialsSignin } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { credentialsSchema, verifyPassword } from "@/lib/password";
import { clientIp, isLimited, LIMITS, recordHit } from "@/lib/rate-limit";

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
/** Magic links need Resend in production; in development the link is printed to the terminal instead. */
export const emailLinkEnabled = Boolean(process.env.RESEND_API_KEY) || process.env.NODE_ENV !== "production";

/** Too many failed attempts for this email or network. Shows as ?error=CredentialsSignin&code=rate_limited. */
export class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

const providers: Provider[] = [
  Credentials({
    id: "password",
    credentials: { email: {}, password: {} },
    // Limits live here, not in the form action, so /api/auth/callback/password is covered too.
    async authorize(input, request) {
      const parsed = credentialsSchema.safeParse(input);
      if (!parsed.success) return null;
      const keys = [`signin-email:${parsed.data.email}`, `signin-ip:${clientIp(request.headers)}`];
      const [emailLimited, ipLimited] = await Promise.all([
        isLimited(keys[0], LIMITS.signinEmail),
        isLimited(keys[1], LIMITS.signinIp),
      ]);
      if (emailLimited || ipLimited) throw new RateLimited();
      const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
      if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
        await Promise.all(keys.map(recordHit));
        return null;
      }
      return { id: user.id, email: user.email, name: user.name };
    },
  }),
];

if (googleEnabled) providers.push(Google);

if (emailLinkEnabled)
  providers.push(
    Resend({
      apiKey: process.env.RESEND_API_KEY || "dev-console",
      from: process.env.EMAIL_FROM || "LexiVault <login@example.com>",
      // Without an email provider configured, print the magic link so local sign-in still works.
      ...(process.env.RESEND_API_KEY
        ? {}
        : {
            sendVerificationRequest: async ({ identifier, url }: { identifier: string; url: string }) => {
              console.log(`\n[magic-link] ${identifier}\n${url}\n`);
            },
          }),
    }),
  );

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The adapter is typed against @prisma/client; the Prisma 7 generated client is compatible at runtime.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  adapter: PrismaAdapter(prisma as any),
  // Password sign-in (Credentials) only works with cookie (JWT) sessions.
  session: { strategy: "jwt" },
  providers,
  pages: { signIn: "/signin", verifyRequest: "/signin/sent", error: "/signin" },
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
  trustHost: true,
});
