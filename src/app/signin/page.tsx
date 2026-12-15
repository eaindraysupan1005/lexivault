import type { Metadata } from "next";
import { Suspense } from "react";
import { signIn, googleEnabled } from "@/auth";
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

async function ErrorNotice({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  if (sp.error)
    return (
      <p role="alert" className="rounded-lg bg-neg-soft px-4 py-3 text-neg">
        That sign-in link didn&apos;t work. It may have expired. Request a new one below.
      </p>
    );
  return null;
}

export default function SignInPage(props: PageProps<"/signin">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-16">
      <Logo />
      <div>
        <h1 className="text-3xl font-bold">Sign in to your vault</h1>
        <p className="mt-2 text-ink-soft">New here? Signing in creates your free account.</p>
      </div>
      <Suspense>
        <ErrorNotice searchParams={props.searchParams as Promise<{ error?: string }>} />
      </Suspense>
      <form action={emailSignIn} className="flex flex-col gap-3">
        <label htmlFor="email" className="font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="rounded-lg border border-line bg-card px-4 py-3 text-ink"
        />
        <button className="rounded-lg bg-ink px-4 py-3 font-semibold text-white hover:bg-ink/90">Email me a sign-in link</button>
      </form>
      {googleEnabled && (
        <form action={googleSignIn}>
          <button className="w-full rounded-lg border border-line bg-card px-4 py-3 font-semibold hover:border-ink">
            Continue with Google
          </button>
        </form>
      )}
    </main>
  );
}
