import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center gap-6 px-5 py-5">
        <Logo />
        <nav aria-label="Main" className="flex gap-5 text-sm font-medium text-ink-soft">
          <Link href="/topics" className="hover:text-ink">
            Topics
          </Link>
        </nav>
        <Link href="/signin" className="ml-auto rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90">
          Start free
        </Link>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-16">{children}</main>
      <footer className="border-t border-line px-5 py-8 text-sm text-ink-soft">
        <div className="mx-auto max-w-5xl">LexiVault helps you learn IELTS Speaking vocabulary by using it.</div>
      </footer>
    </div>
  );
}
