import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { listOrders, getOrg, type OrderRow } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day, money, isoDay } from "@/lib/format";
import { can } from "@/lib/perm";
import { orderTransitionAction } from "../../actions";
import { Panel, PageHeader, Pill, StatusPill, cx } from "@/components/ui";
import { Submit } from "@/components/client";

const diffDays = (a: string, b: string) => Math.round((new Date(a).getTime() - new Date(b).getTime()) / 86400000);

export default async function DeliveriesPage() {
  const s = await requireSession();
  const { t, locale } = await getT();
  const [orders, org] = await Promise.all([listOrders(s.org), getOrg(s.org)]);
  const today = isoDay();
  const open = orders.filter((o) => ["approved", "sent"].includes(o.status) && o.expected_delivery);
  const overdue = open.filter((o) => o.expected_delivery! < today);
  const dueToday = open.filter((o) => o.expected_delivery === today);
  const upcoming = open.filter((o) => o.expected_delivery! > today).sort((a, b) => a.expected_delivery!.localeCompare(b.expected_delivery!));
  const done = orders.filter((o) => o.status === "delivered").slice(0, 10);
  const track = can(s.role, "trackDelivery");

  const Row = ({ o, tone }: { o: OrderRow; tone: "rose" | "saffron" | "sage" }) => (
    <li className={cx("flex flex-wrap items-center gap-3 rounded-xl px-4 py-3", tone === "rose" ? "bg-rose-soft/50" : tone === "saffron" ? "bg-saffron-soft/60" : "bg-sage/50")}>
      <div className="flex-1 min-w-[180px]">
        <Link href={`/app/orders/${o.id}`} className="font-medium hover:text-brand tnum" dir="ltr">{o.number}</Link>
        <span className="text-muted"> · {o.supplier_name}</span>
        <div className="text-[0.8rem] text-muted tnum">{t.expectedDelivery}: {day(o.expected_delivery, locale)}
          {tone === "rose" && <b className="text-rose-deep font-medium"> · {diffDays(today, o.expected_delivery!)} {t.daysLate}</b>}</div>
      </div>
      <StatusPill status={o.status} label={t[`st_${o.status}` as keyof typeof t] as string} />
      <span className="tnum w-28 text-end">{money(o.total, locale, org?.currency, 0)}</span>
      {track && (
        <form action={orderTransitionAction}>
          <input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="deliver" /><input type="hidden" name="delivered_at" value={today} />
          <Submit variant="quiet" className="!h-8 !text-[0.82rem]">{t.markDelivered}</Submit>
        </form>
      )}
    </li>
  );

  const Group = ({ title, list, tone }: { title: string; list: OrderRow[]; tone: "rose" | "saffron" | "sage" }) => (
    <Panel>
      <h2 className="font-medium mb-3 flex items-center gap-2">{title}<Pill tone={tone === "sage" ? "sage" : tone}>{list.length}</Pill></h2>
      {list.length ? <ul className="space-y-2">{list.map((o) => <Row key={o.id} o={o} tone={tone} />)}</ul> : <p className="text-muted text-sm">{t.none}</p>}
    </Panel>
  );

  return (
    <>
      <PageHeader title={t.deliveriesTitle} hint={locale === "ar" ? "الأوامر المعتمدة والمرسلة مرتبة حسب موعد التوريد، مع سجل الالتزام بالمواعيد." : "Approved and sent orders by delivery date, plus each supplier's on-time record."} />
      <div className="space-y-5">
        <Group title={t.overdue} list={overdue} tone="rose" />
        <Group title={t.dueToday} list={dueToday} tone="saffron" />
        <Group title={t.upcoming} list={upcoming} tone="sage" />
        <Panel pad={false} className="overflow-x-auto">
          <h2 className="font-medium p-5 pb-2">{t.st_delivered}</h2>
          <table className="tbl">
            <thead><tr><th>{t.orderNo}</th><th>{t.supplier}</th><th>{t.expectedDelivery}</th><th>{t.deliveredAt}</th><th>{t.status}</th></tr></thead>
            <tbody>
              {done.map((o) => {
                const late = o.delivered_at && o.expected_delivery ? diffDays(o.delivered_at, o.expected_delivery) : 0;
                return (
                  <tr key={o.id}>
                    <td><Link href={`/app/orders/${o.id}`} className="hover:text-brand tnum" dir="ltr">{o.number}</Link></td>
                    <td>{o.supplier_name}</td>
                    <td className="tnum">{day(o.expected_delivery, locale)}</td>
                    <td className="tnum">{day(o.delivered_at, locale)}</td>
                    <td>{late > 0 ? <Pill tone="rose">{t.late} · {late}</Pill> : <Pill tone="brand">{t.onTime}</Pill>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      </div>
    </>
  );
}
