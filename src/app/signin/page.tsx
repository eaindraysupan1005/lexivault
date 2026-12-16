import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signIn, googleEnabled, emailLinkEnabled } from "@/auth";
import { signInWithPassword } from "@/actions/auth";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

async function emailSignIn(formData: FormData) {
  "use server";
  await signIn("resend", { email: String(formData.get("email") ?? ""), redirectTo: "/app" });
}

async function googleSignIn() {
  "use server";
  await signIn("google", { redirectTo: "/app" });
}

async function ErrorNotice({ searchParams }: { searchParams: Promise<{ error?: string; code?: string }> }) {
  const sp = await searchParams;
  if (!sp.error) return null;
  return (
    <p role="alert" className="rounded-lg bg-neg-soft px-4 py-3 text-neg">
      {sp.code === "rate_limited"
        ? "Too many attempts. Wait 15 minutes and try again."
        : sp.error === "CredentialsSignin"
        ? "Wrong email or password."
        : "That sign-in didn't work. If you used an email link, it may have expired. Try again below."}
    </p>
  );
}

const input = "rounded-lg border border-line bg-card px-4 py-3 text-ink";

export default function SignInPage(props: PageProps<"/signin">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-16">
      <Logo />
      <div>
        <h1 className="text-3xl font-bold">Sign in to your vault</h1>
        <p className="mt-2 text-ink-soft">
          New here?{" "}
          <Link href="/signup" className="text-ink underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>
      <Suspense>
        <ErrorNotice searchParams={props.searchParams as Promise<{ error?: string; code?: string }>} />
      </Suspense>
      <form action={signInWithPassword} className="flex flex-col gap-3">
        <label htmlFor="email" className="font-medium">
          Email
        </label>
        <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={input} />
        <label htmlFor="password" className="font-medium">
          Password
        </label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={input} />
        <button className="rounded-lg bg-ink px-4 py-3 font-semibold text-white hover:bg-ink/90">Sign in</button>
      </form>
      {googleEnabled && (
        <form action={googleSignIn}>
          <button className="w-full rounded-lg border border-line bg-card px-4 py-3 font-semibold hover:border-ink">
            Continue with Google
          </button>
        </form>
      )}
      {emailLinkEnabled && (
        <form action={emailSignIn} className="flex flex-col gap-3 border-t border-line pt-6">
          <label htmlFor="link-email" className="font-medium">
            Or get a sign-in link by email
          </label>
          <input id="link-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={input} />
          <button className="rounded-lg border border-line bg-card px-4 py-3 font-semibold hover:border-ink">Email me a sign-in link</button>
        </form>
      )}
    </main>
  );
}
