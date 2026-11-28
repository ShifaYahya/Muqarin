import { requireSession } from "@/lib/auth";
import { listItems, getOrg } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { money, num } from "@/lib/format";
import { can } from "@/lib/perm";
import { deleteItemAction } from "../../actions";
import { Panel, PageHeader, Empty, Pill, btn } from "@/components/ui";
import { ItemSheet, ImportSheet } from "@/components/forms";
import { ConfirmButton } from "@/components/client";
import Link from "next/link";

export default async function ItemsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const s = await requireSession();
  const { t, locale } = await getT();
  const sp = await searchParams;
  const [all, org] = await Promise.all([listItems(s.org), getOrg(s.org)]);
  const cats = [...new Set(all.map((i) => i.category).filter(Boolean))] as string[];
  const needle = (sp.q || "").trim().toLowerCase();
  const items = all.filter((i) => (!sp.cat || i.category === sp.cat) && (!needle || [i.name_ar, i.name_en, i.sku].some((v) => v?.toLowerCase().includes(needle))));
  const edit = can(s.role, "editCatalog");

  return (
    <>
      <PageHeader title={t.items} hint={locale === "ar" ? "كتالوج الأصناف التي تشتريها. يُستخدم لمطابقة عروض الموردين ومقارنتها." : "The catalog of what you buy. Used to match and compare supplier quotes."}
        actions={<>
          <a href="/api/export/items" className={btn("quiet")}>{t.exportCsv}</a>
          {edit && <ImportSheet entity="items" />}
          {edit && <ItemSheet categories={cats} />}
        </>} />
      <form className="flex flex-wrap gap-2 mb-4">
        <input name="q" defaultValue={sp.q} placeholder={t.search} className="ctl max-w-xs" />
        <div className="flex flex-wrap gap-1.5 items-center">
          <Link href="/app/items" className={btn(!sp.cat ? "primary" : "ghost", "sm")}>{t.all}</Link>
          {cats.map((c) => <Link key={c} href={`/app/items?cat=${encodeURIComponent(c)}`} className={btn(sp.cat === c ? "primary" : "ghost", "sm")}>{c}</Link>)}
        </div>
      </form>
      <Panel pad={false} className="overflow-x-auto">
        {items.length ? (
          <table className="tbl">
            <thead><tr><th>{t.item}</th><th>{t.sku}</th><th>{t.category}</th><th>{t.unit}</th><th>{t.lastBest}</th><th>{t.quotesCount}</th>{edit && <th />}</tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td><Link href={`/app/trends?item=${i.id}`} className="hover:text-brand"><div className="font-medium">{i.name_ar}</div>{i.name_en && <div className="text-faint text-[0.8rem]" dir="ltr">{i.name_en}</div>}</Link></td>
                  <td className="text-muted tnum" dir="ltr">{i.sku || "—"}</td>
                  <td>{i.category ? <Pill>{i.category}</Pill> : "—"}</td>
                  <td className="text-muted">{i.unit}</td>
                  <td className="tnum">{i.best ? money(i.best, locale, org?.currency) : <span className="text-faint">{t.noQuote}</span>}</td>
                  <td className="tnum text-muted">{num(i.quotes, locale)}</td>
                  {edit && <td className="text-end whitespace-nowrap">
                    <ItemSheet item={i} categories={cats} />
                    <form action={deleteItemAction} className="inline"><input type="hidden" name="id" value={i.id} /><ConfirmButton message={t.confirmDelete}>{t.delete}</ConfirmButton></form>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty text={t.itemsEmpty} action={edit && <ItemSheet categories={cats} />} />}
      </Panel>
    </>
  );
}
