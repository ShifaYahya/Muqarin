import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { listItems, listSuppliers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { can } from "@/lib/perm";
import { PageHeader, Empty, LinkButton } from "@/components/ui";
import { QuoteEditor } from "@/components/quote-editor";

export default async function NewQuote() {
  const s = await requireSession();
  if (!can(s.role, "editQuotes")) redirect("/app/quotes");
  const { t, locale } = await getT();
  const [suppliers, items] = await Promise.all([listSuppliers(s.org), listItems(s.org)]);
  return (
    <>
      <PageHeader title={t.newQuote} hint={locale === "ar" ? "الصق رسالة المورد ودع مُقارِن يستخرج الأسعار، أو أدخلها يدوياً." : "Paste the supplier's message and let Muqarin pull out the prices, or type them in."} />
      {suppliers.length ? <QuoteEditor suppliers={suppliers} items={items} />
        : <Empty text={t.suppliersEmpty} action={<LinkButton href="/app/suppliers">{t.addSupplier}</LinkButton>} />}
    </>
  );
}
