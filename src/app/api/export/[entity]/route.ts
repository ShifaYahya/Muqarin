import Papa from "papaparse";
import { getSession } from "@/lib/auth";
import { q } from "@/lib/db";

const QUERIES: Record<string, string> = {
  items: `select sku, name_ar, name_en, unit, category from items where org_id = $1 order by category, name_ar`,
  suppliers: `select name, contact_name, phone, email, city, payment_terms, lead_time_days, rating from suppliers where org_id = $1 order by name`,
  quotes: `select s.name as supplier, i.name_ar as item, i.name_en as item_en, ql.unit_price, ql.qty, qq.quote_date, qq.valid_until,
             qq.delivery_date, qq.payment_terms, qq.source, qq.ref
           from quote_lines ql join quotes qq on qq.id = ql.quote_id join suppliers s on s.id = qq.supplier_id join items i on i.id = ql.item_id
           where qq.org_id = $1 order by qq.quote_date desc, s.name`,
  orders: `select p.number, s.name as supplier, p.status, p.created_at::date as created, p.expected_delivery, p.delivered_at,
             p.total, p.baseline_total, (p.baseline_total - p.total) as saving, p.payment_terms
           from purchase_orders p join suppliers s on s.id = p.supplier_id where p.org_id = $1 order by p.created_at desc`,
};

export async function GET(_: Request, { params }: { params: Promise<{ entity: string }> }) {
  const s = await getSession();
  if (!s) return new Response("Unauthorized", { status: 401 });
  const { entity } = await params;
  const sqlText = QUERIES[entity];
  if (!sqlText) return new Response("Not found", { status: 404 });
  const rows = await q(sqlText, [s.org]);
  const csv = "﻿" + Papa.unparse(rows as object[]);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="muqarin-${entity}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
