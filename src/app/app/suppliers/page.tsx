import { requireSession } from "@/lib/auth";
import { listSuppliers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { day, num, pct, waLink } from "@/lib/format";
import { can } from "@/lib/perm";
import { deleteSupplierAction } from "../../actions";
import { Panel, PageHeader, Empty, Stars, btn } from "@/components/ui";
import { SupplierSheet, ImportSheet } from "@/components/forms";
import { ConfirmButton } from "@/components/client";


export default async function SuppliersPage() {
  const s = await requireSession();
  const { t, locale } = await getT();
  const suppliers = await listSuppliers(s.org);
  const edit = can(s.role, "editCatalog");
  return (
    <>
      <PageHeader title={t.suppliers} hint={locale === "ar" ? "موردوك وشروطهم ومدى التزامهم بمواعيد التوريد." : "Your suppliers, their terms, and how reliably they deliver on time."}
        actions={<>
          <a href="/api/export/suppliers" className={btn("quiet")}>{t.exportCsv}</a>
          {edit && <ImportSheet entity="suppliers" />}
          {edit && <SupplierSheet />}
        </>} />
      <Panel pad={false} className="overflow-x-auto">
        {suppliers.length ? (
          <table className="tbl">
            <thead><tr><th>{t.supplier}</th><th>{t.contact}</th><th>{t.paymentTerms}</th><th>{t.leadTime}</th><th>{t.onTimeRate}</th><th>{t.rating}</th><th>{t.quotes}</th>{edit && <th />}</tr></thead>
            <tbody>
              {suppliers.map((sp) => {
                const wa = waLink(sp.phone);
                return (
                  <tr key={sp.id}>
                    <td><div className="font-medium">{sp.name}</div><div className="text-faint text-[0.8rem]">{sp.city || ""}</div></td>
                    <td>
                      <div>{sp.contact_name || "—"}</div>
                      {wa && <a href={wa} target="_blank" rel="noreferrer" className="text-brand text-[0.8rem] tnum hover:underline" dir="ltr">{sp.phone}</a>}
                    </td>
                    <td className="text-muted">{sp.payment_terms || "—"}</td>
                    <td className="tnum">{sp.lead_time_days != null ? `${num(sp.lead_time_days, locale)} ${t.days}` : "—"}</td>
                    <td>
                      {sp.on_time != null ? (
                        <div className="w-28">
                          <div className="tnum text-[0.85rem]">{pct(sp.on_time, locale).replace("+", "")}</div>
                          <div className="h-1.5 rounded-full bg-sage mt-1 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${sp.on_time * 100}%`, background: sp.on_time >= 0.8 ? "var(--color-brand)" : "var(--color-rose)" }} /></div>
                        </div>
                      ) : <span className="text-faint">—</span>}
                    </td>
                    <td><Stars value={sp.rating ? Number(sp.rating) : null} /></td>
                    <td className="tnum text-muted"><div>{num(sp.quotes, locale)}</div><div className="text-[0.75rem] text-faint">{sp.last_quote ? day(sp.last_quote, locale, { day: "numeric", month: "short" }) : ""}</div></td>
                    {edit && <td className="text-end whitespace-nowrap">
                      <SupplierSheet supplier={sp} />
                      <form action={deleteSupplierAction} className="inline"><input type="hidden" name="id" value={sp.id} /><ConfirmButton message={t.confirmDelete}>{t.delete}</ConfirmButton></form>
                    </td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <Empty text={t.suppliersEmpty} action={edit && <SupplierSheet />} />}
      </Panel>
    </>
  );
}
