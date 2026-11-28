import "server-only";
import { q, one } from "./db";

export type Org = { id: string; name: string; currency: string; approval_threshold: string };
export type Item = { id: string; sku: string | null; name_ar: string; name_en: string | null; unit: string; category: string | null };
export type Supplier = {
  id: string; name: string; contact_name: string | null; phone: string | null; email: string | null; city: string | null;
  payment_terms: string | null; lead_time_days: number | null; rating: string | null; notes: string | null;
};
export type Offer = {
  item_id: string; supplier_id: string; unit_price: number; quote_id: string; quote_date: string;
  valid_until: string | null; delivery_date: string | null; payment_terms: string | null;
};
export type OrderRow = {
  id: string; number: string; supplier_id: string; supplier_name: string; supplier_phone: string | null; status: string;
  expected_delivery: string | null; delivered_at: string | null; total: string; baseline_total: string; created_at: string;
  payment_terms: string | null; notes: string | null; decision_note: string | null; approved_at: string | null;
  created_by_name: string | null; approved_by_name: string | null; created_by: string | null;
};

export const getOrg = (org: string) => one<Org>(`select * from orgs where id = $1`, [org]);

export const listItems = (org: string) =>
  q<Item & { best: string | null; quotes: number }>(
    `select i.*,
       (select min(ql.unit_price) from quote_lines ql join quotes qq on qq.id = ql.quote_id
         where ql.item_id = i.id and (qq.valid_until is null or qq.valid_until >= current_date)) as best,
       (select count(*)::int from quote_lines ql where ql.item_id = i.id) as quotes
     from items i where i.org_id = $1 order by i.category nulls last, i.name_ar`,
    [org]
  );

export const listSuppliers = (org: string) =>
  q<Supplier & { quotes: number; orders: number; on_time: number | null; last_quote: string | null }>(
    `select s.*,
       (select count(*)::int from quotes qq where qq.supplier_id = s.id) as quotes,
       (select max(quote_date)::text from quotes qq where qq.supplier_id = s.id) as last_quote,
       (select count(*)::int from purchase_orders p where p.supplier_id = s.id and p.status <> 'cancelled') as orders,
       (select avg(case when p.delivered_at <= p.expected_delivery then 1.0 else 0 end)::float
          from purchase_orders p where p.supplier_id = s.id and p.status = 'delivered') as on_time
     from suppliers s where s.org_id = $1 order by s.name`,
    [org]
  );

export const listQuotes = (org: string) =>
  q<{ id: string; ref: string | null; supplier_id: string; supplier_name: string; quote_date: string; valid_until: string | null;
      delivery_date: string | null; payment_terms: string | null; source: string; lines: number; total: string }>(
    `select qq.id, qq.ref, qq.supplier_id, s.name as supplier_name, qq.quote_date::text, qq.valid_until::text, qq.delivery_date::text,
       qq.payment_terms, qq.source, count(ql.id)::int as lines, coalesce(sum(ql.qty * ql.unit_price), 0) + qq.delivery_fee as total
     from quotes qq join suppliers s on s.id = qq.supplier_id left join quote_lines ql on ql.quote_id = qq.id
     where qq.org_id = $1 group by qq.id, s.name order by qq.quote_date desc, qq.created_at desc`,
    [org]
  );

export async function getQuote(org: string, id: string) {
  const quote = await one<{ id: string; ref: string | null; supplier_id: string; quote_date: string; valid_until: string | null;
    delivery_date: string | null; payment_terms: string | null; delivery_fee: string; notes: string | null; source: string }>(
    `select id, ref, supplier_id, quote_date::text, valid_until::text, delivery_date::text, payment_terms, delivery_fee, notes, source
     from quotes where org_id = $1 and id = $2`, [org, id]);
  if (!quote) return null;
  const lines = await q<{ id: string; item_id: string; qty: string; unit_price: string }>(
    `select id, item_id, qty, unit_price from quote_lines where quote_id = $1 order by id`, [id]);
  return { ...quote, lines };
}

/** Latest offer per (item, supplier). */
export async function latestOffers(org: string, includeExpired = false): Promise<Offer[]> {
  const rows = await q<Offer & { unit_price: string }>(
    `select distinct on (ql.item_id, qq.supplier_id)
       ql.item_id, qq.supplier_id, ql.unit_price, qq.id as quote_id, qq.quote_date::text, qq.valid_until::text,
       qq.delivery_date::text, qq.payment_terms
     from quote_lines ql join quotes qq on qq.id = ql.quote_id
     where qq.org_id = $1 ${includeExpired ? "" : "and (qq.valid_until is null or qq.valid_until >= current_date)"}
     order by ql.item_id, qq.supplier_id, qq.quote_date desc, qq.created_at desc`,
    [org]
  );
  return rows.map((r) => ({ ...r, unit_price: Number(r.unit_price) }));
}

export const priceHistory = (org: string, itemId: string) =>
  q<{ quote_date: string; supplier_id: string; supplier_name: string; unit_price: string }>(
    `select qq.quote_date::text, qq.supplier_id, s.name as supplier_name, ql.unit_price
     from quote_lines ql join quotes qq on qq.id = ql.quote_id join suppliers s on s.id = qq.supplier_id
     where qq.org_id = $1 and ql.item_id = $2 order by qq.quote_date`,
    [org, itemId]
  );

const ORDER_SELECT = `
  select p.id, p.number, p.supplier_id, s.name as supplier_name, s.phone as supplier_phone, p.status,
    p.expected_delivery::text, p.delivered_at::text, p.total, p.baseline_total, p.created_at, p.payment_terms, p.notes,
    p.decision_note, p.approved_at, p.created_by, cu.name as created_by_name, au.name as approved_by_name
  from purchase_orders p join suppliers s on s.id = p.supplier_id
  left join users cu on cu.id = p.created_by left join users au on au.id = p.approved_by`;

export const listOrders = (org: string) =>
  q<OrderRow>(`${ORDER_SELECT} where p.org_id = $1 order by p.created_at desc`, [org]);

export async function getOrder(org: string, id: string) {
  const order = await one<OrderRow>(`${ORDER_SELECT} where p.org_id = $1 and p.id = $2`, [org, id]);
  if (!order) return null;
  const lines = await q<{ id: string; item_id: string; name_ar: string; name_en: string | null; unit: string; qty: string; unit_price: string; baseline_price: string }>(
    `select l.id, l.item_id, i.name_ar, i.name_en, i.unit, l.qty, l.unit_price, l.baseline_price
     from po_lines l join items i on i.id = l.item_id where l.po_id = $1 order by i.name_ar`, [id]);
  const history = await q<{ action: string; created_at: string; user_name: string | null; meta: Record<string, string> }>(
    `select a.action, a.created_at, u.name as user_name, a.meta from activity a left join users u on u.id = a.user_id
     where a.org_id = $1 and a.entity_id = $2 order by a.created_at`, [org, id]);
  return { ...order, lines, history };
}

export async function dashboard(org: string) {
  const [totals] = await q<{ spend: string; baseline: string; open: number; pending: number }>(
    `select coalesce(sum(total) filter (where status in ('approved','sent','delivered')), 0) as spend,
            coalesce(sum(baseline_total) filter (where status in ('approved','sent','delivered')), 0) as baseline,
            count(*) filter (where status in ('approved','sent'))::int as open,
            count(*) filter (where status = 'pending')::int as pending
     from purchase_orders where org_id = $1 and created_at >= date_trunc('year', now())`, [org]);
  const monthly = await q<{ month: string; saved: string; spend: string }>(
    `select to_char(date_trunc('month', created_at), 'YYYY-MM') as month,
            sum(baseline_total - total) as saved, sum(total) as spend
     from purchase_orders where org_id = $1 and status in ('approved','sent','delivered') and created_at >= now() - interval '7 months'
     group by 1 order by 1`, [org]);
  const bySupplier = await q<{ name: string; spend: string }>(
    `select s.name, sum(p.total) as spend from purchase_orders p join suppliers s on s.id = p.supplier_id
     where p.org_id = $1 and p.status in ('approved','sent','delivered') group by s.name order by 2 desc limit 6`, [org]);
  const alerts = await q<{ item_id: string; name_ar: string; name_en: string | null; unit: string; now_best: string; prev_best: string }>(
    `with b as (
       select ql.item_id,
         min(ql.unit_price) filter (where qq.quote_date >= current_date - 30) as now_best,
         min(ql.unit_price) filter (where qq.quote_date < current_date - 30 and qq.quote_date >= current_date - 60) as prev_best
       from quote_lines ql join quotes qq on qq.id = ql.quote_id where qq.org_id = $1 group by ql.item_id)
     select b.*, i.name_ar, i.name_en, i.unit from b join items i on i.id = b.item_id
     where b.now_best > b.prev_best * 1.05 order by (b.now_best / b.prev_best) desc limit 5`, [org]);
  const activity = await q<{ action: string; entity: string; entity_id: string; created_at: string; user_name: string | null; meta: Record<string, string> }>(
    `select a.action, a.entity, a.entity_id, a.created_at, u.name as user_name, a.meta from activity a
     left join users u on u.id = a.user_id where a.org_id = $1 order by a.created_at desc limit 8`, [org]);
  return { totals, monthly, bySupplier, alerts, activity };
}

export const listMembers = (org: string) =>
  q<{ id: string; name: string; email: string; role: string; created_at: string }>(
    `select id, name, email, role, created_at from users where org_id = $1 order by created_at`, [org]);
