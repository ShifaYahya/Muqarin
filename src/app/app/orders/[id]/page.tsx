import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer, Send } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { getOrder, getOrg } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day, money, num, toNum, waLink, isoDay } from "@/lib/format";
import { can } from "@/lib/perm";
import { orderTransitionAction, updateOrderAction } from "../../../actions";
import { Panel, PageHeader, StatusPill, Pill, btn, cx } from "@/components/ui";
import { Submit } from "@/components/client";

const FLOW = ["draft", "pending", "approved", "sent", "delivered"] as const;
const HIST: Record<string, [string, string]> = {
  created: ["أنشأ الأمر", "created the order"], submit: ["أرسله للاعتماد", "submitted for approval"], approve: ["اعتمده", "approved"],
  reject: ["رفضه", "rejected"], send: ["أرسله للمورد", "sent to supplier"], deliver: ["أكّد الاستلام", "confirmed receipt"],
  cancel: ["ألغاه", "cancelled"], auto_approved: ["اعتُمد تلقائياً", "auto-approved"],
};

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { t, locale } = await getT();
  const [o, org] = await Promise.all([getOrder(s.org, id), getOrg(s.org)]);
  if (!o) notFound();
  const ar = locale === "ar";
  const cur = org?.currency || "SAR";
  const total = toNum(o.total);
  const saving = toNum(o.baseline_total) - total;
  const overLimit = total >= toNum(org?.approval_threshold);
  const editable = can(s.role, "createOrder") && ["draft", "rejected"].includes(o.status);
  const stepIdx = FLOW.indexOf(o.status as (typeof FLOW)[number]);
  const canApprove = can(s.role, "approveOrder") && o.status === "pending" && (s.role === "admin" || o.created_by !== s.uid);
  const late = o.status === "delivered" && o.delivered_at && o.expected_delivery && o.delivered_at > o.expected_delivery;

  const waText = [
    `${t.printTitle} ${o.number} — ${org?.name}`,
    ...o.lines.map((l) => `• ${ar ? l.name_ar : l.name_en || l.name_ar}: ${num(l.qty, locale)} ${l.unit} × ${num(l.unit_price, locale)}`),
    `${t.total}: ${money(total, locale, cur)}`,
    `${t.expectedDelivery}: ${day(o.expected_delivery, locale)}`,
  ].join("\n");
  const wa = waLink(o.supplier_phone, waText);

  return (
    <>
      <PageHeader title={`${t.printTitle} ${o.number}`} hint={o.supplier_name}
        actions={<>
          <StatusPill status={o.status} label={t[`st_${o.status}` as keyof typeof t] as string} />
          <Link href={`/print/orders/${o.id}`} target="_blank" className={btn("quiet")}><Printer className="h-4 w-4" />{t.downloadPdf}</Link>
          {wa && ["approved", "sent"].includes(o.status) && <a href={wa} target="_blank" rel="noreferrer" className={btn("quiet")}><Send className="h-4 w-4" />{t.sendWhatsapp}</a>}
        </>} />

      {/* the approval path is a real sequence, so it is numbered */}
      {o.status !== "cancelled" && o.status !== "rejected" && (
        <ol className="flex flex-wrap gap-y-2 items-center mb-6 text-[0.84rem]">
          {FLOW.map((st, i) => (
            <li key={st} className="flex items-center">
              <span className={cx("flex items-center gap-2 rounded-full px-3 py-1.5", i < stepIdx ? "text-brand-deep" : i === stepIdx ? "bg-brand text-white" : "text-faint")}>
                <span className={cx("h-5 w-5 rounded-full grid place-items-center text-[0.7rem] tnum", i < stepIdx ? "bg-brand-soft" : i === stepIdx ? "bg-white/20" : "bg-sage")}>{i + 1}</span>
                {t[`st_${st}` as const]}
              </span>
              {i < FLOW.length - 1 && <span className={cx("w-6 h-px mx-1", i < stepIdx ? "bg-brand" : "bg-line")} aria-hidden />}
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px] items-start">
        <Panel pad={false}>
          <form action={updateOrderAction}>
            <input type="hidden" name="id" value={o.id} />
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>{t.item}</th><th>{t.qty}</th><th>{t.unitPrice}</th><th>{t.baseline}</th><th>{t.total}</th></tr></thead>
                <tbody>
                  {o.lines.map((l) => (
                    <tr key={l.id}>
                      <td><div className="font-medium">{ar ? l.name_ar : l.name_en || l.name_ar}</div><div className="text-faint text-[0.78rem]">{l.unit}</div></td>
                      <td>{editable ? <input name={`qty_${l.id}`} defaultValue={Number(l.qty)} inputMode="decimal" className="ctl tnum w-24" /> : <span className="tnum">{num(l.qty, locale)}</span>}</td>
                      <td className="tnum">{num(l.unit_price, locale)}</td>
                      <td className="tnum text-faint">{num(l.baseline_price, locale)}</td>
                      <td className="tnum">{money(toNum(l.qty) * toNum(l.unit_price), locale, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-5 border-t border-line grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[0.82rem] text-muted mb-1.5">{t.expectedDelivery}</span>
                {editable ? <input type="date" name="expected_delivery" defaultValue={o.expected_delivery ?? ""} className="ctl tnum" /> : <span className="tnum">{day(o.expected_delivery, locale)}</span>}
              </label>
              <div><span className="block text-[0.82rem] text-muted mb-1.5">{t.paymentTerms}</span>{o.payment_terms || "—"}</div>
              <label className="block sm:col-span-2">
                <span className="block text-[0.82rem] text-muted mb-1.5">{t.notes}</span>
                {editable ? <textarea name="notes" rows={2} defaultValue={o.notes ?? ""} className="ctl" /> : <span>{o.notes || "—"}</span>}
              </label>
              {editable && <div className="sm:col-span-2"><Submit variant="quiet">{t.save}</Submit></div>}
            </div>
          </form>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <div className="text-muted text-[0.85rem]">{t.total}</div>
            <div className="font-display text-[2rem] leading-tight tnum">{money(total, locale, cur)}</div>
            {saving > 0 && <div className="mt-1 text-[0.9rem]"><span className="text-muted">{t.saving}: </span><span className="text-brand-deep font-medium tnum">{money(saving, locale, cur)}</span></div>}
            <div className="mt-3">{overLimit ? <Pill tone="saffron">{t.needsApproval} ({money(org?.approval_threshold, locale, cur, 0)})</Pill> : <Pill>{t.autoApproved}</Pill>}</div>
            {o.decision_note && <p className={cx("mt-4 rounded-xl px-3 py-2 text-[0.88rem]", o.status === "rejected" ? "bg-rose-soft text-rose-deep" : "bg-sage")}>{t.decisionNote}: {o.decision_note}</p>}
            {late && <p className="mt-3 text-[0.85rem] text-rose-deep">{t.late}</p>}

            <div className="mt-5 space-y-2">
              {editable && (
                <form action={orderTransitionAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="submit" />
                  <Submit className="w-full">{t.submitForApproval}</Submit></form>
              )}
              {canApprove && (
                <div className="space-y-2">
                  <form action={orderTransitionAction} className="space-y-2">
                    <input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="approve" />
                    <textarea name="note" rows={2} placeholder={t.decisionNote} className="ctl" />
                    <Submit className="w-full">{t.approve}</Submit>
                  </form>
                  <details className="group rounded-xl border border-line">
                    <summary className="cursor-pointer list-none text-center py-2 text-[0.9rem] text-rose-deep hover:bg-rose-soft/50 rounded-xl">{t.reject}</summary>
                    <form action={orderTransitionAction} className="p-3 pt-1 space-y-2">
                      <input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="reject" />
                      <textarea name="note" rows={2} required placeholder={ar ? "سبب الرفض (مطلوب)" : "Reason for rejecting (required)"} className="ctl" />
                      <Submit variant="danger" className="w-full">{t.reject}</Submit>
                    </form>
                  </details>
                </div>
              )}
              {o.status === "pending" && !canApprove && (
                <p className="text-[0.85rem] text-muted bg-sage rounded-xl px-3 py-2">
                  {ar ? "بانتظار اعتماد المعتمِد أو المدير." : "Waiting for an approver or admin to sign off."}
                </p>
              )}
              {o.status === "approved" && can(s.role, "createOrder") && (
                <form action={orderTransitionAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="send" />
                  <Submit className="w-full">{t.markSent}</Submit></form>
              )}
              {["sent", "approved"].includes(o.status) && can(s.role, "trackDelivery") && (
                <form action={orderTransitionAction} className="flex gap-2">
                  <input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="deliver" />
                  <input type="date" name="delivered_at" defaultValue={isoDay()} className="ctl tnum" aria-label={t.deliveredAt} />
                  <Submit variant={o.status === "sent" ? "primary" : "quiet"}>{t.markDelivered}</Submit>
                </form>
              )}
              {["draft", "pending", "approved", "rejected"].includes(o.status) && can(s.role, "createOrder") && (
                <form action={orderTransitionAction}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="cancel" />
                  <button className={btn("danger", "sm") + " w-full"}>{t.cancelOrder}</button></form>
              )}
            </div>
          </Panel>

          <Panel>
            <h2 className="font-medium mb-4">{t.timeline}</h2>
            <ol className="relative border-s border-line ms-1.5 space-y-4">
              {o.history.map((h, i) => (
                <li key={i} className="ps-4 relative">
                  <span className="absolute -start-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand" aria-hidden />
                  <div className="text-[0.88rem]"><b className="font-medium">{h.user_name || "—"}</b> <span className="text-muted">{(HIST[h.action] || [h.action, h.action])[ar ? 0 : 1]}</span></div>
                  {h.meta?.note && <div className="text-[0.82rem] text-muted mt-0.5">“{h.meta.note}”</div>}
                  <div className="text-[0.76rem] text-faint tnum">{day(h.created_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
                </li>
              ))}
              {!o.history.length && <li className="ps-4 text-[0.85rem] text-muted">{t.createdBy}: {o.created_by_name || "—"} · {day(o.created_at, locale)}</li>}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
