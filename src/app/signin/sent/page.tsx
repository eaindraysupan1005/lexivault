import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Check your inbox", robots: { index: false } };

export default function SentPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Logo />
      <h1 className="text-3xl font-bold">Check your inbox</h1>
      <p className="text-ink-soft">
        We sent you a sign-in link. Open it on this device to go to your vault. The link expires in 24 hours.
      </p>
      <Link href="/signin" className="text-ink underline underline-offset-4">
        Use a different email
      </Link>
    </main>
  );
}
