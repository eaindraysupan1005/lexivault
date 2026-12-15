import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";

const providers: Provider[] = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) providers.push(Google);

providers.push(
  Resend({
    apiKey: process.env.RESEND_API_KEY || "dev-console",
    from: process.env.EMAIL_FROM || "LexiVault <login@example.com>",
    // Without an email provider configured, print the magic link so local sign-in still works.
    ...(process.env.RESEND_API_KEY
      ? {}
      : {
          sendVerificationRequest: async ({ identifier, url }: { identifier: string; url: string }) => {
            if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not configured");
            console.log(`\n[magic-link] ${identifier}\n${url}\n`);
          },
        }),
  }),
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The adapter is typed against @prisma/client; the Prisma 7 generated client is compatible at runtime.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  adapter: PrismaAdapter(prisma as any),
  session: { strategy: "database" },
  providers,
  pages: { signIn: "/signin", verifyRequest: "/signin/sent", error: "/signin" },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
  trustHost: true,
});

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
