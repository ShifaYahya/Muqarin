import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { dashboard, getOrg } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { money, num, pct, day, itemName, toNum } from "@/lib/format";
import { can } from "@/lib/perm";
import { Panel, PageHeader, LinkButton, Pill } from "@/components/ui";
import { SavingsChart, SupplierSpend } from "@/components/charts";

const ACTION_LABEL: Record<string, [string, string]> = {
  created: ["أنشأ", "created"], updated: ["عدّل", "updated"], submit: ["أرسل للاعتماد", "submitted"], approve: ["اعتمد", "approved"],
  reject: ["رفض", "rejected"], send: ["أرسل للمورد", "sent"], deliver: ["أكّد استلام", "received"], cancel: ["ألغى", "cancelled"],
  auto_approved: ["اعتُمد تلقائياً", "auto-approved"], seeded: ["جهّز البيانات التجريبية", "loaded sample data"], member_added: ["أضاف عضواً", "added a member"],
};

export default async function Dashboard() {
  const s = await requireSession();
  const { t, locale } = await getT();
  const [d, org] = await Promise.all([dashboard(s.org), getOrg(s.org)]);
  const cur = org?.currency || "SAR";
  const spend = toNum(d.totals.spend);
  const baseline = toNum(d.totals.baseline);
  const saved = baseline - spend;
  const rate = baseline ? saved / baseline : 0;
  const ar = locale === "ar";

  return (
    <>
      <PageHeader
        title={ar ? `أهلاً ${s.name.split(" ")[0]}` : `Hello, ${s.name.split(" ")[0]}`}
        hint={ar ? "هذا ما وفّرته المقارنة لك هذا العام، وما يحتاج انتباهك اليوم." : "Here's what comparing has saved you this year, and what needs attention today."}
        actions={can(s.role, "editQuotes") && <LinkButton href="/app/quotes/new">{t.newQuote}</LinkButton>}
      />

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Panel className="relative overflow-hidden">
          <div className="text-muted text-[0.9rem]">{t.totalSaved}</div>
          <div className="font-display text-[3.2rem] leading-[1.1] mt-1 text-brand-deep tnum">{money(saved, locale, cur, 0)}</div>
          <p className="mt-3 text-[0.95rem] leading-relaxed max-w-md">
            {ar ? <>دفعت <b className="tnum font-medium">{money(spend, locale, cur, 0)}</b> بدلاً من <b className="tnum font-medium">{money(baseline, locale, cur, 0)}</b> لنفس الكميات.</>
                : <>You paid <b className="tnum font-medium">{money(spend, locale, cur, 0)}</b> instead of <b className="tnum font-medium">{money(baseline, locale, cur, 0)}</b> for the same quantities.</>}
          </p>
          <p className="text-faint text-[0.8rem] mt-2 max-w-md">{t.savedHint}</p>
          <dl className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-line">
            <div><dt className="text-[0.8rem] text-muted">{t.savingRate}</dt><dd className="font-medium text-lg tnum mt-0.5">{pct(rate, locale)}</dd></div>
            <div><dt className="text-[0.8rem] text-muted">{t.openOrders}</dt><dd className="font-medium text-lg tnum mt-0.5"><Link href="/app/deliveries" className="hover:text-brand">{d.totals.open}</Link></dd></div>
            <div><dt className="text-[0.8rem] text-muted">{t.pendingApprovals}</dt><dd className="font-medium text-lg tnum mt-0.5"><Link href="/app/orders?status=pending" className={d.totals.pending ? "text-saffron-deep hover:underline" : ""}>{d.totals.pending}</Link></dd></div>
          </dl>
        </Panel>

        <Panel>
          <h2 className="font-medium mb-3">{t.monthlySavings}</h2>
          {d.monthly.length ? <SavingsChart data={d.monthly.map((m) => ({ month: m.month, saved: toNum(m.saved), spend: toNum(m.spend) }))} />
            : <p className="text-muted text-sm py-10 text-center">{t.ordersEmpty}</p>}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3 mt-5">
        <Panel>
          <h2 className="font-medium">{t.priceAlerts}</h2>
          <p className="text-faint text-[0.8rem] mt-1 mb-4">{t.priceAlertsHint}</p>
          {d.alerts.length ? (
            <ul className="space-y-3">
              {d.alerts.map((a) => {
                const ch = toNum(a.now_best) / toNum(a.prev_best) - 1;
                return (
                  <li key={a.item_id}>
                    <Link href={`/app/trends?item=${a.item_id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 bg-rose-soft/50 hover:bg-rose-soft transition-colors">
                      <span className="min-w-0">
                        <span className="block truncate">{itemName(a, locale)}</span>
                        <span className="block text-[0.8rem] text-muted tnum">{num(a.prev_best, locale)} {ar ? "←" : "→"} {num(a.now_best, locale)}</span>
                      </span>
                      <Pill tone="rose">{pct(ch, locale)}</Pill>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-muted text-sm">{t.noAlerts}</p>}
        </Panel>

        <Panel>
          <h2 className="font-medium mb-4">{t.spendBySupplier}</h2>
          <SupplierSpend data={d.bySupplier.map((b) => ({ name: b.name, spend: toNum(b.spend) }))} />
        </Panel>

        <Panel>
          <h2 className="font-medium mb-4">{t.recentActivity}</h2>
          <ol className="space-y-3.5">
            {d.activity.map((a, i) => (
              <li key={i} className="flex gap-3 text-[0.88rem]">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-brand/60 shrink-0" aria-hidden />
                <span className="min-w-0">
                  <span className="font-medium">{a.user_name || "—"}</span>{" "}
                  <span className="text-muted">{(ACTION_LABEL[a.action] || [a.action, a.action])[ar ? 0 : 1]}</span>{" "}
                  {a.entity === "order" && a.meta?.number ? <Link className="text-brand hover:underline" href={`/app/orders/${a.entity_id}`}>{a.meta.number}</Link>
                    : a.entity === "quote" ? <Link className="text-brand hover:underline" href={`/app/quotes/${a.entity_id}`}>{ar ? "عرض سعر" : "a quote"}</Link> : null}
                  <span className="block text-faint text-[0.78rem]">{day(a.created_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  );
}
