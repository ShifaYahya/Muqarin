import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { getOrg, listOrders } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day, money, toNum } from "@/lib/format";
import { can } from "@/lib/perm";
import { Panel, PageHeader, Empty, StatusPill, LinkButton, btn, cx } from "@/components/ui";

const TABS = ["all", "draft", "pending", "approved", "sent", "delivered", "rejected"] as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; created?: string }> }) {
  const s = await requireSession();
  const { t, locale } = await getT();
  const sp = await searchParams;
  const [all, org] = await Promise.all([listOrders(s.org), getOrg(s.org)]);
  const status = TABS.includes(sp.status as (typeof TABS)[number]) ? sp.status! : "all";
  const orders = status === "all" ? all : all.filter((o) => o.status === status);
  const count = (st: string) => (st === "all" ? all.length : all.filter((o) => o.status === st).length);
  return (
    <>
      <PageHeader title={t.orders}
        hint={locale === "ar" ? "من المسودة إلى الاعتماد ثم الإرسال والاستلام. الأوامر فوق حد الاعتماد تنتظر توقيع المعتمِد." : "From draft to approval, sent, and received. Orders above the approval limit wait for an approver."}
        actions={<>
          <a href="/api/export/orders" className={btn("quiet")}>{t.exportCsv}</a>
          {can(s.role, "createOrder") && <LinkButton href="/app/compare">{t.newOrder}</LinkButton>}
        </>} />
      {sp.created && <p className="mb-4 rounded-xl bg-brand-soft text-brand-deep px-4 py-3 text-[0.9rem]">{locale === "ar" ? "تم إنشاء أوامر الشراء كمسودات. راجعها وأرسلها للاعتماد." : "Purchase orders were created as drafts. Review and submit them for approval."}</p>}
      <div className="flex flex-wrap gap-1.5 mb-4" role="tablist">
        {TABS.map((tab) => (
          <Link key={tab} href={tab === "all" ? "/app/orders" : `/app/orders?status=${tab}`} role="tab" aria-selected={status === tab}
            className={cx(btn(status === tab ? "primary" : "ghost", "sm"), "gap-1.5")}>
            {tab === "all" ? t.all : t[`st_${tab}` as const]}
            <span className={cx("tnum text-[0.72rem]", status === tab ? "text-white/80" : "text-faint")}>{count(tab)}</span>
          </Link>
        ))}
      </div>
      <Panel pad={false} className="overflow-x-auto">
        {orders.length ? (
          <table className="tbl">
            <thead><tr><th>{t.orderNo}</th><th>{t.supplier}</th><th>{t.status}</th><th>{t.date}</th><th>{t.expectedDelivery}</th><th>{t.total}</th><th>{t.saving}</th></tr></thead>
            <tbody>
              {orders.map((o) => {
                const saving = toNum(o.baseline_total) - toNum(o.total);
                return (
                  <tr key={o.id}>
                    <td><Link href={`/app/orders/${o.id}`} className="font-medium text-brand-deep hover:underline tnum" dir="ltr">{o.number}</Link></td>
                    <td>{o.supplier_name}</td>
                    <td><StatusPill status={o.status} label={t[`st_${o.status}` as keyof typeof t] as string} /></td>
                    <td className="tnum text-muted">{day(o.created_at, locale)}</td>
                    <td className="tnum">{day(o.expected_delivery, locale)}</td>
                    <td className="tnum">{money(o.total, locale, org?.currency)}</td>
                    <td className="tnum text-brand-deep">{saving > 0 ? money(saving, locale, org?.currency) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <Empty text={t.ordersEmpty} action={can(s.role, "createOrder") && <LinkButton href="/app/compare">{t.compare}</LinkButton>} />}
      </Panel>
    </>
  );
}
