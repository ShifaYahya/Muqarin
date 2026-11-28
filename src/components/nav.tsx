"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Scale, MessageSquareText, ClipboardList, Truck, TrendingUp, Package, Users, Settings2 } from "lucide-react";
import { useT } from "./i18n";
import { cx } from "./ui";

const NAV = [
  { href: "/app", key: "dashboard", icon: BarChart3 },
  { href: "/app/compare", key: "compare", icon: Scale },
  { href: "/app/quotes", key: "quotes", icon: MessageSquareText },
  { href: "/app/orders", key: "orders", icon: ClipboardList },
  { href: "/app/deliveries", key: "deliveries", icon: Truck },
  { href: "/app/trends", key: "trends", icon: TrendingUp },
  { href: "/app/items", key: "items", icon: Package },
  { href: "/app/suppliers", key: "suppliers", icon: Users },
  { href: "/app/settings", key: "team", icon: Settings2 },
] as const;

export function Nav({ pending, onNavigate }: { pending: number; onNavigate?: () => void }) {
  const { t } = useT();
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, key, icon: Icon }, i) => {
        const active = href === "/app" ? path === "/app" : path.startsWith(href);
        return (
          <div key={href}>
            {(i === 6) && <div className="h-px bg-sage-2 my-3 mx-3" />}
            <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cx("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.92rem] transition-colors",
                active ? "bg-surface text-ink shadow-[var(--shadow-lift)] font-medium" : "text-muted hover:text-ink hover:bg-sage-2/60")}>
              <Icon className={cx("h-[18px] w-[18px] shrink-0", active ? "text-brand" : "text-faint group-hover:text-muted")} strokeWidth={1.8} />
              <span className="flex-1">{t[key]}</span>
              {key === "orders" && pending > 0 && (
                <span className="tnum min-w-5 h-5 px-1.5 rounded-full bg-saffron text-ink text-[0.72rem] font-semibold grid place-items-center">{pending}</span>
              )}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

export function MobileNav({ pending }: { pending: number }) {
  return (
    <details className="lg:hidden group relative">
      <summary className="list-none cursor-pointer h-10 w-10 grid place-items-center rounded-xl border border-line bg-surface" aria-label="Menu">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" /></svg>
      </summary>
      <div className="absolute z-40 mt-2 inset-x-auto start-0 w-64 bg-sage rounded-2xl p-2 shadow-[var(--shadow-pop)]">
        <Nav pending={pending} onNavigate={() => document.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"))} />
      </div>
    </details>
  );
}
