import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { getOrg } from "@/lib/data";
import { one } from "@/lib/db";
import { getT } from "@/lib/i18n";
import { logoutAction, setLocaleAction } from "../actions";
import { Nav, MobileNav } from "@/components/nav";
import { Wordmark } from "@/components/brand";
import { btn } from "@/components/ui";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const { t, locale } = await getT();
  const [org, pending] = await Promise.all([
    getOrg(s.org),
    one<{ n: number }>(`select count(*)::int as n from purchase_orders where org_id=$1 and status='pending'`, [s.org]),
  ]);
  const badge = s.role === "admin" || s.role === "approver" ? pending?.n ?? 0 : 0;
  const isDemo = s.email.endsWith("@muqarin.app");

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="hidden lg:flex flex-col gap-6 bg-sage px-4 py-6 sticky top-0 h-dvh">
        <Link href="/app" className="px-2"><Wordmark /></Link>
        <div className="px-3 py-3 rounded-xl bg-sage-2/60">
          <div className="text-[0.78rem] text-muted">{t.orgName}</div>
          <div className="font-medium truncate">{org?.name}</div>
        </div>
        <div className="flex-1 overflow-y-auto -mx-1 px-1"><Nav pending={badge} /></div>
        <UserBlock name={s.name} role={t[`role_${s.role}` as const]} t={t} locale={locale} />
      </aside>

      <div className="min-w-0">
        <header className="lg:hidden flex items-center justify-between gap-3 px-4 py-3 border-b border-line bg-mist/90 backdrop-blur sticky top-0 z-30">
          <MobileNav pending={badge} />
          <Link href="/app"><Wordmark /></Link>
          <form action={setLocaleAction}><input type="hidden" name="lang" value={locale === "ar" ? "en" : "ar"} /><button className={btn("ghost", "sm")}>{t.language}</button></form>
        </header>
        {isDemo && (
          <div className="no-print bg-lavender-soft text-[#4b4496] text-[0.84rem] px-4 md:px-8 py-2 flex flex-wrap gap-x-4 gap-y-1 items-center">
            <span>{locale === "ar" ? "أنت في مساحة العرض التجريبية. جرّب أدواراً مختلفة لترى الصلاحيات." : "You're in the demo workspace. Switch roles to see permissions in action."}</span>
            <span className="text-[#6e67b8]">{t.role}: <b className="font-medium">{t[`role_${s.role}` as const]}</b></span>
          </div>
        )}
        <main className="px-4 md:px-8 py-7 md:py-9 max-w-[1240px]">{children}</main>
      </div>
    </div>
  );
}

function UserBlock({ name, role, t, locale }: { name: string; role: string; t: Awaited<ReturnType<typeof getT>>["t"]; locale: string }) {
  return (
    <div className="border-t border-sage-2 pt-4 px-1 space-y-3">
      <div className="flex items-center gap-3 px-2">
        <span className="h-9 w-9 rounded-full bg-brand text-white grid place-items-center font-display text-lg">{name.trim()[0]}</span>
        <div className="min-w-0">
          <div className="font-medium truncate text-[0.92rem]">{name}</div>
          <div className="text-[0.78rem] text-muted">{role}</div>
        </div>
      </div>
      <div className="flex gap-1">
        <form action={setLocaleAction} className="flex-1"><input type="hidden" name="lang" value={locale === "ar" ? "en" : "ar"} /><button className={btn("ghost", "sm") + " w-full"}>{t.language}</button></form>
        <form action={logoutAction} className="flex-1"><button className={btn("ghost", "sm") + " w-full"}>{t.signOut}</button></form>
      </div>
    </div>
  );
}
