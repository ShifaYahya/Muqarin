import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { getQuote, listItems, listSuppliers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day } from "@/lib/format";
import { can } from "@/lib/perm";
import { deleteQuoteAction } from "../../../actions";
import { PageHeader, LinkButton, Pill } from "@/components/ui";
import { QuoteEditor } from "@/components/quote-editor";
import { ConfirmButton } from "@/components/client";

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { t, locale } = await getT();
  const [quote, suppliers, items] = await Promise.all([getQuote(s.org, id), listSuppliers(s.org), listItems(s.org)]);
  if (!quote) notFound();
  const sup = suppliers.find((x) => x.id === quote.supplier_id);
  const edit = can(s.role, "editQuotes");
  return (
    <>
      <PageHeader title={sup?.name || t.quotes} hint={`${t.quoteDate}: ${day(quote.quote_date, locale)}`}
        actions={<>
          {!edit && <Pill>{t.readOnly}</Pill>}
          <LinkButton variant="quiet" href={`/app/compare?items=${quote.lines.map((l) => l.item_id).join(",")}`}>{t.compare}</LinkButton>
          {edit && <form action={deleteQuoteAction}><input type="hidden" name="id" value={quote.id} /><ConfirmButton message={t.confirmDelete}>{t.delete}</ConfirmButton></form>}
        </>} />
      <QuoteEditor suppliers={suppliers} items={items} initial={quote} readOnly={!edit} />
    </>
  );
}
