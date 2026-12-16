import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signUpWithPassword } from "@/actions/auth";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

const MESSAGES: Record<string, string> = {
  exists: "An account with this email already exists. Sign in instead.",
  invalid: "Use a valid email and a password of 8–72 characters.",
  mismatch: "Passwords don't match.",
  ratelimited: "Too many sign-ups from this network. Try again in an hour.",
};

async function ErrorNotice({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const message = sp.error ? MESSAGES[sp.error] : undefined;
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-neg-soft px-4 py-3 text-neg">
      {message}{" "}
      {sp.error === "exists" && (
        <Link href="/signin" className="underline underline-offset-4">
          Go to sign in
        </Link>
      )}
    </p>
  );
}

const input = "rounded-lg border border-line bg-card px-4 py-3 text-ink";

export default function SignUpPage(props: { searchParams: Promise<{ error?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-16">
      <Logo />
      <div>
        <h1 className="text-3xl font-bold">Create your free account</h1>
        <p className="mt-2 text-ink-soft">
          Already have one?{" "}
          <Link href="/signin" className="text-ink underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
      <Suspense>
        <ErrorNotice searchParams={props.searchParams} />
      </Suspense>
      <form action={signUpWithPassword} className="flex flex-col gap-3">
        <label htmlFor="email" className="font-medium">
          Email
        </label>
        <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={input} />
        <label htmlFor="password" className="font-medium">
          Password <span className="font-normal text-ink-soft">(8–72 characters)</span>
        </label>
        <input id="password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={input} />
        <label htmlFor="confirm" className="font-medium">
          Confirm password
        </label>
        <input id="confirm" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={input} />
        <button className="rounded-lg bg-ink px-4 py-3 font-semibold text-white hover:bg-ink/90">Create account</button>
      </form>
    </main>
  );
}
