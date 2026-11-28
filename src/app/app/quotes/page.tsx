import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { listQuotes, getOrg } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day, money, isoDay } from "@/lib/format";
import { can } from "@/lib/perm";
import { Panel, PageHeader, Empty, Pill, LinkButton, btn } from "@/components/ui";
import { ImportSheet } from "@/components/forms";

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ supplier?: string }> }) {
  const s = await requireSession();
  const { t, locale } = await getT();
  const sp = await searchParams;
  const [all, org] = await Promise.all([listQuotes(s.org), getOrg(s.org)]);
  const quotes = sp.supplier ? all.filter((x) => x.supplier_id === sp.supplier) : all;
  const edit = can(s.role, "editQuotes");
  const today = isoDay();
  return (
    <>
      <PageHeader title={t.quotes} hint={locale === "ar" ? "كل عرض سعر وصلك، سواء من واتساب أو إدخال يدوي أو ملف." : "Every quote you've received — from WhatsApp, typed in, or imported."}
        actions={<>
          <a href="/api/export/quotes" className={btn("quiet")}>{t.exportCsv}</a>
          {edit && <ImportSheet entity="quotes" />}
          {edit && <LinkButton href="/app/quotes/new">{t.newQuote}</LinkButton>}
        </>} />
      <Panel pad={false} className="overflow-x-auto">
        {quotes.length ? (
          <table className="tbl">
            <thead><tr><th>{t.supplier}</th><th>{t.quoteDate}</th><th>{t.validUntil}</th><th>{t.deliveryDate}</th><th>{t.paymentTerms}</th><th>{t.lines}</th><th>{t.total}</th><th>{t.source}</th></tr></thead>
            <tbody>
              {quotes.map((x) => {
                const expired = x.valid_until && x.valid_until < today;
                return (
                  <tr key={x.id}>
                    <td><Link href={`/app/quotes/${x.id}`} className="font-medium hover:text-brand">{x.supplier_name}</Link>{x.ref && <div className="text-faint text-[0.78rem]" dir="ltr">{x.ref}</div>}</td>
                    <td className="tnum">{day(x.quote_date, locale)}</td>
                    <td className="tnum">{expired ? <Pill tone="rose">{t.expired}</Pill> : day(x.valid_until, locale)}</td>
                    <td className="tnum text-muted">{day(x.delivery_date, locale)}</td>
                    <td className="text-muted">{x.payment_terms || "—"}</td>
                    <td className="tnum">{x.lines}</td>
                    <td className="tnum">{money(x.total, locale, org?.currency)}</td>
                    <td><Pill tone={x.source === "whatsapp" ? "brand" : x.source === "csv" ? "lavender" : "sage"}>{t[`src_${x.source}` as keyof typeof t] as string}</Pill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <Empty text={t.quotesEmpty} action={edit && <LinkButton href="/app/quotes/new">{t.newQuote}</LinkButton>} />}
      </Panel>
    </>
  );
}
