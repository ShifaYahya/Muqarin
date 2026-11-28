import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { getOrg, latestOffers, listItems, listSuppliers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { can } from "@/lib/perm";
import { PageHeader, Empty, LinkButton, btn } from "@/components/ui";
import { CompareMatrix } from "@/components/compare-matrix";

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ items?: string; expired?: string }> }) {
  const s = await requireSession();
  const { t } = await getT();
  const sp = await searchParams;
  const includeExpired = sp.expired === "1";
  const [items, suppliers, offers, org] = await Promise.all([listItems(s.org), listSuppliers(s.org), latestOffers(s.org, includeExpired), getOrg(s.org)]);
  const counts = new Map<string, number>();
  offers.forEach((o) => counts.set(o.item_id, (counts.get(o.item_id) || 0) + 1));
  const quoted = new Set(counts.keys());
  const requested = (sp.items || "").split(",").filter((id) => quoted.has(id));
  const initial = requested.length ? requested : [...counts].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([id]) => id);
  const qs = new URLSearchParams({ ...(sp.items ? { items: sp.items } : {}), ...(includeExpired ? {} : { expired: "1" }) });

  return (
    <>
      <PageHeader title={t.compareTitle} hint={t.compareHint}
        actions={<Link href={`/app/compare?${qs}`} className={btn(includeExpired ? "primary" : "quiet", "sm")}>{t.includeExpired}</Link>} />
      {offers.length ? (
        <CompareMatrix items={items} suppliers={suppliers} offers={offers} initialSelected={initial} canOrder={can(s.role, "createOrder")} currency={org?.currency || "SAR"} />
      ) : (
        <Empty text={t.quotesEmpty} action={can(s.role, "editQuotes") && <LinkButton href="/app/quotes/new">{t.newQuote}</LinkButton>} />
      )}
    </>
  );
}
