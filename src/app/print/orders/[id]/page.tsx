import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { getOrder, getOrg } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day, money, num, toNum } from "@/lib/format";
import { Wordmark } from "@/components/brand";
import { PrintButton } from "@/components/print-button";

export default async function PrintOrder({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { t, locale } = await getT();
  const [o, org] = await Promise.all([getOrder(s.org, id), getOrg(s.org)]);
  if (!o) notFound();
  const cur = org?.currency || "SAR";
  const ar = locale === "ar";
  return (
    <div className="bg-white min-h-dvh">
      <article className="max-w-[800px] mx-auto p-8 md:p-12 text-[0.92rem]">
        <header className="flex justify-between items-start gap-6 pb-6 border-b-2 border-brand">
          <div>
            <Wordmark />
            <div className="mt-4 font-medium text-lg">{org?.name}</div>
          </div>
          <div className="text-end">
            <div className="font-display text-3xl text-brand-deep">{t.printTitle}</div>
            <div className="tnum mt-1"><bdi>{o.number}</bdi></div>
            <div className="text-muted mt-1">{day(o.created_at, locale)}</div>
            <div className="mt-2 inline-block rounded-full bg-brand-soft text-brand-deep px-3 py-0.5 text-sm">{t[`st_${o.status}` as keyof typeof t] as string}</div>
          </div>
        </header>
        <section className="grid grid-cols-2 gap-6 py-6">
          <div><div className="text-muted text-sm">{t.supplier}</div><div className="font-medium mt-1">{o.supplier_name}</div><div className="tnum text-muted"><bdi>{o.supplier_phone}</bdi></div></div>
          <div className="grid grid-cols-2 gap-3">
            <div><div className="text-muted text-sm">{t.expectedDelivery}</div><div className="tnum mt-1">{day(o.expected_delivery, locale)}</div></div>
            <div><div className="text-muted text-sm">{t.paymentTerms}</div><div className="mt-1">{o.payment_terms || "—"}</div></div>
          </div>
        </section>
        <table className="w-full border-collapse">
          <thead><tr className="bg-sage text-start">
            <th className="text-start p-2.5 font-medium">#</th><th className="text-start p-2.5 font-medium">{t.item}</th><th className="text-start p-2.5 font-medium">{t.unit}</th>
            <th className="text-start p-2.5 font-medium">{t.qty}</th><th className="text-start p-2.5 font-medium">{t.unitPrice}</th><th className="text-end p-2.5 font-medium">{t.total}</th>
          </tr></thead>
          <tbody>
            {o.lines.map((l, i) => (
              <tr key={l.id} className="border-b border-line">
                <td className="p-2.5 tnum text-muted">{i + 1}</td>
                <td className="p-2.5">{ar ? l.name_ar : l.name_en || l.name_ar}</td>
                <td className="p-2.5 text-muted">{l.unit}</td>
                <td className="p-2.5 tnum">{num(l.qty, locale)}</td>
                <td className="p-2.5 tnum">{num(l.unit_price, locale)}</td>
                <td className="p-2.5 tnum text-end">{money(toNum(l.qty) * toNum(l.unit_price), locale, cur)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={5} className="p-3 text-end font-medium">{t.total}</td><td className="p-3 text-end font-display text-xl tnum">{money(o.total, locale, cur)}</td></tr></tfoot>
        </table>
        {o.notes && <p className="mt-6"><span className="text-muted">{t.notes}: </span>{o.notes}</p>}
        <footer className="grid grid-cols-2 gap-10 mt-16 text-sm">
          <div className="border-t border-line pt-2"><div className="text-muted">{t.createdBy}</div><div className="mt-1">{o.created_by_name || "—"}</div></div>
          <div className="border-t border-line pt-2"><div className="text-muted">{t.approvedBy}</div><div className="mt-1">{o.approved_by_name || (o.approved_at ? t.autoApproved : "—")}</div></div>
        </footer>
      </article>
      <PrintButton label={t.downloadPdf} auto />
    </div>
  );
}
