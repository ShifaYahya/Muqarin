"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useT } from "./i18n";
import { btn, cx, PriceBar, Stars } from "./ui";
import { createOrdersAction } from "@/app/actions";
import type { Item, Offer, Supplier } from "@/lib/data";

export function CompareMatrix({ items, suppliers, offers, initialSelected, canOrder, currency }: {
  items: Item[]; suppliers: Supplier[]; offers: Offer[]; initialSelected: string[]; canOrder: boolean; currency: string;
}) {
  const { t, locale } = useT();
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [pick, setPick] = useState<Record<string, string>>({});
  const [strategy, setStrategy] = useState<"split" | "single">("split");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const today = new Date().toISOString().slice(0, 10);
  const nf = (v: number, d = 2) => new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const money = (v: number) => new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
  const dateF = (d: string) => new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "short" }).format(new Date(d + "T00:00:00"));
  const iname = (i: Item) => (locale === "en" && i.name_en ? i.name_en : i.name_ar);

  const rows = useMemo(() => items.filter((i) => selected.includes(i.id)), [items, selected]);
  const offerMap = useMemo(() => {
    const m = new Map<string, Offer>();
    offers.forEach((o) => m.set(`${o.item_id}:${o.supplier_id}`, o));
    return m;
  }, [offers]);
  const cols = useMemo(() => suppliers.filter((s) => rows.some((r) => offerMap.has(`${r.id}:${s.id}`))), [suppliers, rows, offerMap]);
  const qtyOf = (id: string) => Number(qty[id] ?? 10) || 0;

  const stats = useMemo(() => {
    const per: Record<string, { min: number; max: number; avg: number; best: string | null }> = {};
    rows.forEach((r) => {
      const os = cols.map((c) => offerMap.get(`${r.id}:${c.id}`)).filter(Boolean) as Offer[];
      const prices = os.map((o) => o.unit_price);
      const best = os.reduce<Offer | null>((b, o) => (!b || o.unit_price < b.unit_price ? o : b), null);
      per[r.id] = { min: Math.min(...prices), max: Math.max(...prices), avg: prices.reduce((a, b) => a + b, 0) / (prices.length || 1), best: best?.supplier_id ?? null };
    });
    return per;
  }, [rows, cols, offerMap]);

  // Basket per supplier (only items they quote)
  const baskets = useMemo(() => cols.map((c) => {
    let total = 0, covered = 0;
    rows.forEach((r) => { const o = offerMap.get(`${r.id}:${c.id}`); if (o) { total += o.unit_price * qtyOf(r.id); covered++; } });
    return { supplier: c, total, covered };
  }).sort((a, b) => b.covered - a.covered || a.total - b.total), [cols, rows, offerMap, qty]); // eslint-disable-line react-hooks/exhaustive-deps
  const singleBest = baskets.find((b) => b.covered === rows.length) ?? baskets[0];

  const chosen = (itemId: string) => {
    if (strategy === "single" && singleBest && offerMap.has(`${itemId}:${singleBest.supplier.id}`)) return singleBest.supplier.id;
    return pick[itemId] ?? stats[itemId]?.best ?? null;
  };
  const plan = rows.map((r) => ({ item: r, supplier: chosen(r.id) })).filter((p) => p.supplier && qtyOf(p.item.id) > 0);
  const planTotal = plan.reduce((a, p) => a + (offerMap.get(`${p.item.id}:${p.supplier}`)?.unit_price ?? 0) * qtyOf(p.item.id), 0);
  const avgTotal = plan.reduce((a, p) => a + (stats[p.item.id]?.avg ?? 0) * qtyOf(p.item.id), 0);
  const ordersCount = new Set(plan.map((p) => p.supplier)).size;

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const quoted = items.filter((i) => offers.some((o) => o.item_id === i.id));

  const submit = () => start(async () => {
    setError(null);
    const res = await createOrdersAction({ lines: plan.map((p) => ({ item_id: p.item.id, supplier_id: p.supplier!, qty: qtyOf(p.item.id) })) });
    if (res.error) return setError(res.error);
    router.push(res.ids?.length === 1 ? `/app/orders/${res.ids[0]}` : "/app/orders?created=1");
  });

  return (
    <div className="space-y-5">
      <div>
        <div className="text-[0.82rem] text-muted mb-2">{t.selectItems}</div>
        <div className="flex flex-wrap gap-1.5">
          {quoted.map((i) => {
            const on = selected.includes(i.id);
            return (
              <button key={i.id} type="button" onClick={() => toggle(i.id)} aria-pressed={on}
                className={cx("inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[0.85rem] border transition-colors",
                  on ? "bg-brand text-white border-brand" : "bg-surface border-line text-muted hover:border-brand/50 hover:text-ink")}>
                {on && <Check className="h-3.5 w-3.5" />}{iname(i)}
              </button>
            );
          })}
        </div>
      </div>

      <section className="bg-surface rounded-[var(--radius-panel)] border border-line/70 shadow-[var(--shadow-lift)] overflow-x-auto">
        {rows.length && cols.length ? (
          <table className="w-full border-separate border-spacing-0 text-[0.9rem]">
            <thead>
              <tr>
                <th className="sticky start-0 z-10 bg-surface text-start font-medium text-muted text-[0.8rem] p-4 border-b border-line min-w-[190px]">{t.item}</th>
                <th className="text-start font-medium text-muted text-[0.8rem] p-4 border-b border-line">{t.quantity}</th>
                {cols.map((c) => {
                  const isSingle = strategy === "single" && singleBest?.supplier.id === c.id;
                  return (
                    <th key={c.id} className={cx("text-start align-bottom p-4 border-b border-line min-w-[170px] font-normal", isSingle && "bg-brand-soft/60")}>
                      <div className="font-medium text-ink leading-snug">{c.name}</div>
                      <div className="text-[0.76rem] text-muted mt-1 flex flex-wrap gap-x-2">
                        <span>{c.payment_terms || "—"}</span>
                        {c.lead_time_days != null && <span className="tnum">{c.lead_time_days} {t.days}</span>}
                      </div>
                      <div className="text-[0.76rem] mt-0.5"><Stars value={c.rating ? Number(c.rating) : null} /></div>
                    </th>
                  );
                })}
                <th className="text-start font-medium text-muted text-[0.8rem] p-4 border-b border-line">{t.spread}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const st = stats[r.id];
                const sel = chosen(r.id);
                return (
                  <tr key={r.id}>
                    <td className="sticky start-0 z-10 bg-surface p-4 border-b border-line/60">
                      <div className="font-medium">{iname(r)}</div>
                      <div className="text-faint text-[0.78rem]">{r.unit}</div>
                    </td>
                    <td className="p-4 border-b border-line/60">
                      <input inputMode="decimal" value={qty[r.id] ?? "10"} onChange={(e) => setQty((q) => ({ ...q, [r.id]: e.target.value }))} className="ctl tnum w-20" aria-label={`${t.quantity} ${iname(r)}`} />
                    </td>
                    {cols.map((c) => {
                      const o = offerMap.get(`${r.id}:${c.id}`);
                      if (!o) return <td key={c.id} className="p-4 border-b border-line/60 text-faint text-[0.82rem]">{t.noQuote}</td>;
                      const isBest = st.best === c.id;
                      const isSel = sel === c.id;
                      const expired = o.valid_until && o.valid_until < today;
                      return (
                        <td key={c.id} className="p-2 border-b border-line/60">
                          <button type="button" disabled={!canOrder || strategy === "single"} onClick={() => setPick((p) => ({ ...p, [r.id]: c.id }))}
                            className={cx("w-full text-start rounded-xl p-2.5 transition-colors border",
                              isBest ? "bg-saffron-soft border-saffron/40" : "border-transparent hover:bg-sage/60",
                              isSel && "ring-2 ring-brand ring-offset-1 ring-offset-surface",
                              isSel && isBest && "best-in")}
                            aria-pressed={isSel}>
                            <span className="flex items-center justify-between gap-2">
                              <span className={cx("tnum text-[1.02rem]", isBest ? "font-semibold text-saffron-deep" : expired ? "text-faint line-through" : "text-ink")}>{nf(o.unit_price)}</span>
                              {isBest && <span className="text-[0.7rem] font-semibold bg-saffron text-ink rounded-full px-2 py-0.5">{t.bestPrice}</span>}
                              {!isBest && expired && <span className="text-[0.7rem] text-rose-deep">{t.expired}</span>}
                            </span>
                            <PriceBar value={o.unit_price} min={st.min} max={st.max} />
                            <span className="block text-[0.72rem] text-faint mt-1.5 tnum">
                              {o.delivery_date ? `${t.deliveryDate}: ${dateF(o.delivery_date)}` : dateF(o.quote_date)}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                    <td className="p-4 border-b border-line/60 tnum text-muted">
                      {st.max > st.min ? <span className={(st.max - st.min) / st.min > 0.1 ? "text-rose-deep" : ""}>{nf(((st.max - st.min) / st.min) * 100, 0)}%</span> : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="p-10 text-center text-muted">{locale === "ar" ? "اختر صنفاً واحداً على الأقل له عروض لبدء المقارنة." : "Choose at least one quoted item to start comparing."}</p>
        )}
      </section>

      {rows.length > 0 && cols.length > 0 && (
        <section className="grid gap-5 lg:grid-cols-[1fr_380px] items-start">
          <div className="bg-surface rounded-[var(--radius-panel)] border border-line/70 shadow-[var(--shadow-lift)] p-5">
            <h2 className="font-medium mb-3">{t.cheapestBasket}</h2>
            <ul className="space-y-2">
              {baskets.map((b) => (
                <li key={b.supplier.id} className="flex items-center gap-3">
                  <span className="flex-1 min-w-0 truncate text-[0.9rem]">{b.supplier.name}</span>
                  <span className="text-[0.78rem] text-faint tnum">{b.covered}/{rows.length}</span>
                  <span className={cx("tnum w-28 text-end", b === singleBest && "font-semibold text-brand-deep")}>{money(b.total)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-ink text-mist rounded-[var(--radius-panel)] p-5 shadow-[var(--shadow-pop)]">
            <div className="flex p-1 gap-1 rounded-xl bg-white/10 mb-4">
              {(["split", "single"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setStrategy(s)}
                  className={cx("flex-1 rounded-lg py-1.5 text-[0.8rem] transition-colors", strategy === s ? "bg-mist text-ink font-medium" : "text-mist/70 hover:text-mist")}>
                  {s === "split" ? t.splitBest : t.singleSupplier}
                </button>
              ))}
            </div>
            <div className="text-mist/70 text-[0.85rem]">{t.total}</div>
            <div className="font-display text-[2.2rem] leading-tight tnum">{money(planTotal)}</div>
            <div className="mt-2 text-[0.88rem]">
              <span className="text-mist/70">{t.estSaving}: </span>
              <span className="text-saffron font-medium tnum">{money(Math.max(0, avgTotal - planTotal))}</span>
            </div>
            {canOrder && (
              <button type="button" onClick={submit} disabled={pending || !plan.length} className={cx(btn("saffron"), "w-full mt-5")}>
                {pending && <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />}
                {t.generatePO} ({ordersCount})
              </button>
            )}
            {error && <p role="alert" className="mt-3 text-[0.85rem] text-rose-soft">{error}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
