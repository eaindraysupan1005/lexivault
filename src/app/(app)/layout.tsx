import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/auth";
import { requireUser } from "@/lib/session";
import { Logo } from "@/components/Logo";
import { NavLinks } from "@/components/NavLinks";
import { TimezoneSync } from "@/components/TimezoneSync";

async function doSignOut() {
  "use server";
  await signOut({ redirectTo: "/" });
}

async function Streak() {
  const user = await requireUser();
  return (
    <span className="text-sm text-ink-soft" title="Days in a row you've practised">
      🔥 {user.streakCount}-day streak
    </span>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <TimezoneSync current={user.timezone} />
      {children}
    </>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <Logo href="/app" />
          <Suspense fallback={<NavLinks static />}>
            <NavLinks />
          </Suspense>
          <div className="ml-auto flex items-center gap-4">
            <Suspense>
              <Streak />
            </Suspense>
            <form action={doSignOut}>
              <button className="text-sm text-ink-soft underline-offset-4 hover:underline">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
          <Guard>{children}</Guard>
        </Suspense>
      </main>
      <footer className="px-5 py-6 text-center text-sm text-ink-soft">
        <Link href="/topics" className="underline-offset-4 hover:underline">
          Browse all topics
        </Link>
      </footer>
    </div>
  );
}
