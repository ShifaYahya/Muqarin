import { requireSession } from "@/lib/auth";
import { getOrg, listItems, priceHistory } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { itemName, money, pct, toNum } from "@/lib/format";
import { Panel, PageHeader, Empty, Pill } from "@/components/ui";
import { PriceLines } from "@/components/charts";
import { ItemPicker } from "@/components/item-picker";

export default async function TrendsPage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const s = await requireSession();
  const { t, locale } = await getT();
  const sp = await searchParams;
  const [items, org] = await Promise.all([listItems(s.org), getOrg(s.org)]);
  const quoted = items.filter((i) => i.quotes > 0);
  const item = quoted.find((i) => i.id === sp.item) ?? quoted[0];
  if (!item) return (<><PageHeader title={t.trendsTitle} hint={t.trendsHint} /><Empty text={t.quotesEmpty} /></>);

  const rows = await priceHistory(s.org, item.id);
  const supNames = new Map(rows.map((r) => [r.supplier_id, r.supplier_name]));
  const byDate = new Map<string, Record<string, number | string>>();
  rows.forEach((r) => {
    const d = byDate.get(r.quote_date) || { date: r.quote_date };
    d[r.supplier_id] = toNum(r.unit_price);
    byDate.set(r.quote_date, d);
  });
  const data = [...byDate.values()];
  const prices = rows.map((r) => toNum(r.unit_price));
  const cutoff = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
  const bestIn = (from: string, to: string) => Math.min(...rows.filter((r) => r.quote_date >= from && r.quote_date < to).map((r) => toNum(r.unit_price)));
  const recent = bestIn(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10), "9999");
  const old = bestIn(new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10), cutoff);
  const change = isFinite(recent) && isFinite(old) ? recent / old - 1 : null;
  const cur = org?.currency;

  return (
    <>
      <PageHeader title={t.trendsTitle} hint={t.trendsHint} actions={<ItemPicker items={quoted.map((i) => ({ id: i.id, label: itemName(i, locale) }))} value={item.id} />} />
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-5">
        {[
          [t.minPrice, money(Math.min(...prices), locale, cur)],
          [t.avgPrice, money(prices.reduce((a, b) => a + b, 0) / prices.length, locale, cur)],
          [t.maxPrice, money(Math.max(...prices), locale, cur)],
        ].map(([l, v]) => (
          <Panel key={l} className="!p-4"><div className="text-[0.8rem] text-muted">{l}</div><div className="font-medium text-lg tnum mt-1">{v}<span className="text-faint text-sm"> /{item.unit}</span></div></Panel>
        ))}
        <Panel className="!p-4">
          <div className="text-[0.8rem] text-muted">{t.change90}</div>
          <div className="mt-1.5">{change == null ? "—" : <Pill tone={change > 0.02 ? "rose" : change < -0.02 ? "brand" : "sage"}>{pct(change, locale)}</Pill>}</div>
        </Panel>
      </div>
      <Panel>
        <h2 className="font-medium mb-2">{itemName(item, locale)} <span className="text-faint font-normal text-sm">· {item.unit}</span></h2>
        <PriceLines data={data} series={[...supNames].map(([key, name]) => ({ key, name }))} />
      </Panel>
    </>
  );
}
