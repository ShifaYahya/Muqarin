"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Plus, Trash2, MessageSquareText, PencilLine } from "lucide-react";
import { useT } from "./i18n";
import { btn, cx, Field } from "./ui";
import { Toast } from "./client";
import { parseQuoteAction, quickCreateItem, saveQuoteAction } from "@/app/actions";
import type { Item, Supplier } from "@/lib/data";

type Line = { key: string; item_id: string; qty: string; unit_price: string; text?: string };
type Initial = {
  id?: string; supplier_id?: string; ref?: string | null; quote_date?: string; valid_until?: string | null; delivery_date?: string | null;
  payment_terms?: string | null; delivery_fee?: string | number; notes?: string | null; source?: string;
  lines?: { item_id: string; qty: string; unit_price: string }[];
};
const k = () => Math.random().toString(36).slice(2);
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

export function QuoteEditor({ suppliers, items: initialItems, initial, readOnly }: { suppliers: Supplier[]; items: Item[]; initial?: Initial; readOnly?: boolean }) {
  const { t, locale } = useT();
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [mode, setMode] = useState<"whatsapp" | "manual">(initial?.id ? "manual" : "whatsapp");
  const [message, setMessage] = useState("");
  const [engine, setEngine] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [parsing, startParse] = useTransition();
  const [saving, startSave] = useTransition();
  const [head, setHead] = useState({
    supplier_id: initial?.supplier_id ?? "",
    ref: initial?.ref ?? "",
    quote_date: initial?.quote_date ?? today(),
    valid_until: initial?.valid_until ?? plusDays(7),
    delivery_date: initial?.delivery_date ?? "",
    payment_terms: initial?.payment_terms ?? "",
    delivery_fee: String(initial?.delivery_fee ?? "0"),
    notes: initial?.notes ?? "",
    source: initial?.source ?? "manual",
  });
  const [lines, setLines] = useState<Line[]>(
    initial?.lines?.length ? initial.lines.map((l) => ({ key: k(), item_id: l.item_id, qty: String(Number(l.qty)), unit_price: String(Number(l.unit_price)) })) : [{ key: k(), item_id: "", qty: "1", unit_price: "" }]
  );
  const set = (p: Partial<typeof head>) => setHead((h) => ({ ...h, ...p }));
  const setLine = (key: string, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const name = (it: Item) => (locale === "en" && it.name_en ? it.name_en : it.name_ar);
  const total = useMemo(() => lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.unit_price) || 0), 0) + (Number(head.delivery_fee) || 0), [lines, head.delivery_fee]);

  const onSupplier = (id: string) => {
    const sp = suppliers.find((x) => x.id === id);
    set({ supplier_id: id, payment_terms: head.payment_terms || sp?.payment_terms || "", delivery_date: head.delivery_date || (sp?.lead_time_days != null ? plusDays(sp.lead_time_days) : "") });
  };

  const extract = () => startParse(async () => {
    setError(null);
    const res = await parseQuoteAction(message);
    if ("error" in res) return setError(res.error);
    if (!res.lines.length) return setError(locale === "ar" ? "لم نجد أسعاراً في الرسالة. تأكد أن كل صنف وسعره في سطر." : "No prices found. Make sure each item and its price are on one line.");
    setEngine(res.engine);
    setLines(res.lines.map((l) => ({ key: k(), item_id: l.item_id ?? "", qty: String(l.qty || 1), unit_price: String(l.unit_price), text: l.text })));
    set({
      source: "whatsapp",
      payment_terms: res.payment_terms || head.payment_terms,
      delivery_date: res.delivery_date || head.delivery_date,
      delivery_fee: res.delivery_fee ? String(res.delivery_fee) : head.delivery_fee,
      notes: head.notes || message.slice(0, 500),
    });
  });

  const createItem = (line: Line) => startParse(async () => {
    if (!line.text) return;
    const id = await quickCreateItem(line.text);
    setItems((its) => [...its, { id, name_ar: line.text!, name_en: null, sku: null, unit: "kg", category: null }]);
    setLine(line.key, { item_id: id });
  });

  const save = () => startSave(async () => {
    setError(null);
    const valid = lines.filter((l) => l.item_id && l.unit_price !== "");
    const res = await saveQuoteAction({
      id: initial?.id ?? null, ...head, source: head.source as "manual" | "whatsapp" | "csv",
      delivery_fee: Number(head.delivery_fee) || 0,
      valid_until: head.valid_until || null, delivery_date: head.delivery_date || null,
      lines: valid.map((l) => ({ item_id: l.item_id, qty: Number(l.qty) || 1, unit_price: Number(l.unit_price) })),
    });
    if (res.error) return setError(res.error);
    setFlash(t.saved);
    router.push(initial?.id ? `/app/quotes/${res.id}` : `/app/compare?items=${valid.map((l) => l.item_id).join(",")}`);
    router.refresh();
  });

  const unmatched = lines.filter((l) => !l.item_id && l.text).length;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,400px)_1fr] items-start">
      {/* source panel */}
      {!readOnly && (
        <section className="bg-surface rounded-[var(--radius-panel)] border border-line/70 shadow-[var(--shadow-lift)] overflow-hidden xl:sticky xl:top-6">
          <div className="flex p-1.5 gap-1 bg-sage/70">
            {(["whatsapp", "manual"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)}
                className={cx("flex-1 inline-flex items-center justify-center gap-2 h-9 rounded-lg text-[0.88rem] transition-colors", mode === m ? "bg-surface shadow-sm text-ink font-medium" : "text-muted hover:text-ink")}>
                {m === "whatsapp" ? <MessageSquareText className="h-4 w-4" /> : <PencilLine className="h-4 w-4" />}
                {m === "whatsapp" ? t.fromWhatsapp : t.manualEntry}
              </button>
            ))}
          </div>
          {mode === "whatsapp" ? (
            <div className="p-5">
              <h2 className="font-medium">{t.pasteTitle}</h2>
              <p className="text-muted text-[0.86rem] mt-1 mb-3 leading-relaxed">{t.pasteHint}</p>
              {/* chat-bubble styled input: reads like the message it came from */}
              <div className="rounded-2xl rounded-ss-sm bg-[#e7f3ec] p-1">
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={9} placeholder={t.pastePlaceholder}
                  className="w-full bg-transparent resize-y p-3 text-[0.93rem] leading-7 outline-none placeholder:text-faint" />
              </div>
              <button type="button" onClick={extract} disabled={parsing || !message.trim()} className={cx(btn("primary"), "w-full mt-3")}>
                {parsing ? <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {parsing ? t.extracting : t.extract}
              </button>
              {engine && <p className="text-[0.78rem] text-faint mt-2 text-center">{t.extractedBy}: {engine === "rules" ? (locale === "ar" ? "القواعد المدمجة" : "built-in rules") : engine}</p>}
            </div>
          ) : (
            <div className="p-5 text-muted text-[0.9rem] leading-relaxed">
              {locale === "ar" ? "أدخل كل صنف وسعر الوحدة كما ورد في عرض المورد. يمكنك أيضاً استيراد عروض متعددة من ملف CSV في صفحة العروض." : "Enter each item and its unit price as quoted. You can also import many quotes from a CSV on the Quotes page."}
            </div>
          )}
        </section>
      )}

      {/* review & save */}
      <section className="bg-surface rounded-[var(--radius-panel)] border border-line/70 shadow-[var(--shadow-lift)] p-5 md:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t.supplier} className="sm:col-span-2 lg:col-span-1">
            <select value={head.supplier_id} onChange={(e) => onSupplier(e.target.value)} className="ctl" disabled={readOnly} required>
              <option value="">{t.pickSupplier}</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label={t.quoteDate}><input type="date" value={head.quote_date} onChange={(e) => set({ quote_date: e.target.value })} className="ctl tnum" disabled={readOnly} /></Field>
          <Field label={t.validUntil}><input type="date" value={head.valid_until ?? ""} onChange={(e) => set({ valid_until: e.target.value })} className="ctl tnum" disabled={readOnly} /></Field>
          <Field label={t.deliveryDate}><input type="date" value={head.delivery_date ?? ""} onChange={(e) => set({ delivery_date: e.target.value })} className="ctl tnum" disabled={readOnly} /></Field>
          <Field label={t.paymentTerms}><input value={head.payment_terms ?? ""} onChange={(e) => set({ payment_terms: e.target.value })} className="ctl" disabled={readOnly} /></Field>
          <Field label={t.reference}><input value={head.ref ?? ""} onChange={(e) => set({ ref: e.target.value })} className="ctl" dir="ltr" disabled={readOnly} /></Field>
        </div>

        <div className="flex items-center justify-between mt-7 mb-2">
          <h3 className="font-medium">{engine ? t.reviewLines : t.lines}</h3>
          {unmatched > 0 && <span className="text-[0.82rem] text-saffron-deep bg-saffron-soft rounded-full px-2.5 py-0.5">{unmatched} · {t.unmatched}</span>}
        </div>
        <div className="overflow-x-auto -mx-2">
          <table className="tbl min-w-[560px]">
            <thead><tr><th className="w-[46%]">{t.item}</th><th>{t.qty}</th><th>{t.unitPrice}</th><th>{t.total}</th>{!readOnly && <th />}</tr></thead>
            <tbody>
              {lines.map((l) => {
                const it = items.find((x) => x.id === l.item_id);
                return (
                  <tr key={l.key} className={cx(!l.item_id && l.text && "bg-saffron-soft/40")}>
                    <td>
                      {l.text && <div className="text-[0.78rem] text-muted mb-1">“{l.text}”</div>}
                      <div className="flex gap-2">
                        <select value={l.item_id} onChange={(e) => setLine(l.key, { item_id: e.target.value })} className="ctl" disabled={readOnly}>
                          <option value="">{t.pickItem}</option>
                          {items.map((i) => <option key={i.id} value={i.id}>{name(i)} · {i.unit}</option>)}
                        </select>
                        {!l.item_id && l.text && !readOnly && (
                          <button type="button" onClick={() => createItem(l)} className={btn("quiet", "sm") + " h-auto"}>{t.createItem}</button>
                        )}
                      </div>
                    </td>
                    <td><input inputMode="decimal" value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} className="ctl tnum w-24" disabled={readOnly} /></td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <input inputMode="decimal" value={l.unit_price} onChange={(e) => setLine(l.key, { unit_price: e.target.value })} className="ctl tnum w-28" disabled={readOnly} />
                        {it && <span className="text-faint text-[0.78rem]">/{it.unit}</span>}
                      </div>
                    </td>
                    <td className="tnum text-muted">{((Number(l.qty) || 0) * (Number(l.unit_price) || 0)).toFixed(2)}</td>
                    {!readOnly && <td><button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className={btn("ghost", "sm")} aria-label={t.delete}><Trash2 className="h-4 w-4" /></button></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!readOnly && (
          <button type="button" onClick={() => setLines((ls) => [...ls, { key: k(), item_id: "", qty: "1", unit_price: "" }])} className={cx(btn("ghost", "sm"), "mt-2")}>
            <Plus className="h-4 w-4" /> {t.addLine}
          </button>
        )}

        <div className="grid gap-4 sm:grid-cols-[180px_1fr] mt-6 pt-5 border-t border-line">
          <Field label={t.deliveryFee}><input inputMode="decimal" value={head.delivery_fee} onChange={(e) => set({ delivery_fee: e.target.value })} className="ctl tnum" disabled={readOnly} /></Field>
          <Field label={t.notes}><textarea rows={2} value={head.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} className="ctl" disabled={readOnly} /></Field>
        </div>

        {error && <p role="alert" className="mt-4 text-[0.88rem] text-rose-deep bg-rose-soft rounded-[var(--radius-ctl)] px-3 py-2">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
          <div className="text-muted">{t.total}: <span className="font-display text-xl text-ink tnum ms-1">{total.toFixed(2)}</span></div>
          {!readOnly && (
            <button type="button" onClick={save} disabled={saving || !head.supplier_id} className={btn("primary")}>
              {saving && <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />}
              {t.saveQuote}
            </button>
          )}
        </div>
      </section>
      {flash && <Toast text={flash} />}
    </div>
  );
}
