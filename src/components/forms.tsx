"use client";

import { ActionForm, Sheet, Submit } from "./client";
import { useT } from "./i18n";
import { btn, Field } from "./ui";
import { saveItemAction, saveSupplierAction, importCsvAction } from "@/app/actions";
import type { Item, Supplier } from "@/lib/data";

const UNITS = ["kg", "g", "L", "pc", "tray", "bag", "tin", "box", "pack", "carton", "m", "m²", "ton"];

export function ItemSheet({ item, categories }: { item?: Item; categories: string[] }) {
  const { t } = useT();
  return (
    <Sheet title={item ? t.edit : t.addItem} trigger={item ? t.edit : t.addItem} triggerClass={item ? btn("ghost", "sm") : btn("primary")}>
      {(close) => (
        <ActionForm action={saveItemAction} onDone={close} toast={t.saved} className="grid gap-4 sm:grid-cols-2">
          {item && <input type="hidden" name="id" value={item.id} />}
          <Field label={t.nameAr}><input name="name_ar" required defaultValue={item?.name_ar} className="ctl" dir="rtl" /></Field>
          <Field label={t.nameEn}><input name="name_en" defaultValue={item?.name_en ?? ""} className="ctl" dir="ltr" /></Field>
          <Field label={t.sku}><input name="sku" defaultValue={item?.sku ?? ""} className="ctl" dir="ltr" /></Field>
          <Field label={t.unit}>
            <select name="unit" defaultValue={item?.unit ?? "kg"} className="ctl">{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          </Field>
          <Field label={t.category} className="sm:col-span-2">
            <input name="category" list="cats" defaultValue={item?.category ?? ""} className="ctl" />
            <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btn("ghost")}>{t.cancel}</button>
            <Submit>{t.save}</Submit>
          </div>
        </ActionForm>
      )}
    </Sheet>
  );
}

export function SupplierSheet({ supplier }: { supplier?: Supplier }) {
  const { t } = useT();
  return (
    <Sheet title={supplier ? t.edit : t.addSupplier} trigger={supplier ? t.edit : t.addSupplier} triggerClass={supplier ? btn("ghost", "sm") : btn("primary")}>
      {(close) => (
        <ActionForm action={saveSupplierAction} onDone={close} toast={t.saved} className="grid gap-4 sm:grid-cols-2">
          {supplier && <input type="hidden" name="id" value={supplier.id} />}
          <Field label={t.name} className="sm:col-span-2"><input name="name" required defaultValue={supplier?.name} className="ctl" /></Field>
          <Field label={t.contact}><input name="contact_name" defaultValue={supplier?.contact_name ?? ""} className="ctl" /></Field>
          <Field label={t.phone}><input name="phone" type="tel" dir="ltr" defaultValue={supplier?.phone ?? ""} className="ctl" placeholder="+966 5x xxx xxxx" /></Field>
          <Field label={t.email}><input name="email" type="email" dir="ltr" defaultValue={supplier?.email ?? ""} className="ctl" /></Field>
          <Field label={t.city}><input name="city" defaultValue={supplier?.city ?? ""} className="ctl" /></Field>
          <Field label={t.paymentTerms}><input name="payment_terms" defaultValue={supplier?.payment_terms ?? ""} className="ctl" placeholder="آجل ٣٠ يوم" /></Field>
          <Field label={`${t.leadTime} (${t.days})`}><input name="lead_time_days" type="number" min="0" defaultValue={supplier?.lead_time_days ?? ""} className="ctl tnum" /></Field>
          <Field label={`${t.rating} (1–5)`}><input name="rating" type="number" min="1" max="5" step="0.1" defaultValue={supplier?.rating ?? ""} className="ctl tnum" /></Field>
          <Field label={t.notes} className="sm:col-span-2"><textarea name="notes" rows={2} defaultValue={supplier?.notes ?? ""} className="ctl" /></Field>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btn("ghost")}>{t.cancel}</button>
            <Submit>{t.save}</Submit>
          </div>
        </ActionForm>
      )}
    </Sheet>
  );
}

const TEMPLATES: Record<string, string> = {
  items: "sku,name_ar,name_en,unit,category\nVEG-010,خيار,Cucumber,kg,خضار",
  suppliers: "name,contact_name,phone,email,city,payment_terms,lead_time_days\nمؤسسة النخبة,أحمد,+966500000000,,الرياض,آجل ٣٠ يوم,2",
  quotes: "supplier,item,unit_price,qty,quote_date,valid_until,delivery_date,payment_terms\nمؤسسة الوادي للخضار والفواكه,طماطم,4.10,20,2026-11-28,2026-12-10,2026-11-30,آجل ١٥ يوم",
};

export function ImportSheet({ entity }: { entity: "items" | "suppliers" | "quotes" }) {
  const { t, locale } = useT();
  const sample = `data:text/csv;charset=utf-8,﻿${encodeURIComponent(TEMPLATES[entity])}`;
  return (
    <Sheet title={t.importCsv} trigger={t.importCsv} triggerClass={btn("quiet")}>
      {(close) => (
        <ActionForm action={importCsvAction} onDone={() => setTimeout(close, 900)} toast={t.saved} className="space-y-4">
          <input type="hidden" name="entity" value={entity} />
          <p className="text-muted text-[0.9rem] leading-relaxed">
            {locale === "ar" ? "الصف الأول يجب أن يحتوي أسماء الأعمدة. حمّل القالب لترى الصيغة المطلوبة." : "The first row must contain column names. Download the template to see the expected format."}
          </p>
          <pre className="text-[0.75rem] bg-sage rounded-xl p-3 overflow-x-auto" dir="ltr">{TEMPLATES[entity].split("\n")[0]}</pre>
          <a href={sample} download={`muqarin-${entity}-template.csv`} className="text-brand text-sm hover:underline">{locale === "ar" ? "تحميل القالب" : "Download template"}</a>
          <input type="file" name="file" accept=".csv,text/csv" required className="ctl file:me-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:text-brand-deep" />
          <div className="flex justify-end gap-2"><button type="button" onClick={close} className={btn("ghost")}>{t.cancel}</button><Submit>{t.importCsv}</Submit></div>
        </ActionForm>
      )}
    </Sheet>
  );
}
