"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/app", label: "Home" },
  { href: "/learn", label: "Learn" },
  { href: "/vault", label: "Vault" },
  { href: "/practice", label: "Practice" },
  { href: "/studio", label: "Studio" },
];

export function NavLinks(props: { static?: boolean }) {
  return props.static ? <NavList path="" /> : <ActiveNav />;
}

function ActiveNav() {
  return <NavList path={usePathname()} />;
}

function NavList({ path }: { path: string }) {
  return (
    <nav aria-label="Main" className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
      {LINKS.map((l) => {
        const active = path === l.href || (l.href !== "/app" && path.startsWith(l.href));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${active ? "bg-hl text-ink" : "text-ink-soft hover:text-ink"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
