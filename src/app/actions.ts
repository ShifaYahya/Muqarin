"use server";

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import Papa from "papaparse";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql, q, one } from "@/lib/db";
import { createSession, destroySession, requirePermission, requireSession, type Session } from "@/lib/auth";
import { can, type Role, ROLES } from "@/lib/perm";
import { latestOffers } from "@/lib/data";
import { parseQuote, type ParsedQuote } from "@/lib/parse";
import { DEMO_PASSWORD, seedOrgData } from "@/lib/seed";

type Result = { ok?: boolean; error?: string; message?: string };
const str = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() ? v.trim() : null);
const numOr = (v: FormDataEntryValue | null, d: number | null = null) => {
  const s = str(v);
  return s == null || isNaN(Number(s)) ? d : Number(s);
};
async function log(s: Session, entity: string, entityId: string | null, action: string, meta: Record<string, unknown> = {}) {
  await q(`insert into activity (org_id, user_id, entity, entity_id, action, meta) values ($1,$2,$3,$4,$5,$6)`,
    [s.org, s.uid, entity, entityId, action, JSON.stringify(meta)]);
}

// ---------------- auth ----------------
const ensureDb = () => { if (!process.env.DATABASE_URL) redirect("/login?setup=1"); };

export async function loginAction(_: Result, fd: FormData): Promise<Result> {
  ensureDb();
  const email = (str(fd.get("email")) || "").toLowerCase();
  const user = await one<{ id: string; org_id: string; name: string; password_hash: string; role: Role }>(
    `select id, org_id, name, password_hash, role from users where email = $1`, [email]);
  if (!user || !(await bcrypt.compare(String(fd.get("password") || ""), user.password_hash))) return { error: "invalidLogin" };
  await createSession({ uid: user.id, org: user.org_id, role: user.role, name: user.name, email });
  redirect("/app");
}

export async function demoLoginAction(fd: FormData) {
  ensureDb();
  const role = String(fd.get("role") || "admin");
  const email = `${ROLES.includes(role as Role) ? role : "admin"}@muqarin.app`;
  const user = await one<{ id: string; org_id: string; name: string; password_hash: string; role: Role }>(
    `select id, org_id, name, password_hash, role from users where email = $1`, [email]);
  if (!user || !(await bcrypt.compare(DEMO_PASSWORD, user.password_hash))) redirect("/login?demo=missing");
  await createSession({ uid: user.id, org: user.org_id, role: user.role, name: user.name, email });
  redirect("/app");
}

export async function signupAction(_: Result, fd: FormData): Promise<Result> {
  ensureDb();
  const data = z.object({
    name: z.string().min(2), business: z.string().min(2), email: z.string().email(), password: z.string().min(8),
  }).safeParse({ name: str(fd.get("name")), business: str(fd.get("business")), email: (str(fd.get("email")) || "").toLowerCase(), password: fd.get("password") });
  if (!data.success) return { error: "Please fill every field. Password needs at least 8 characters." };
  if (await one(`select 1 from users where email = $1`, [data.data.email])) return { error: "emailTaken" };
  const [org] = await q<{ id: string }>(`insert into orgs (name) values ($1) returning id`, [data.data.business]);
  const [user] = await q<{ id: string }>(
    `insert into users (org_id, email, name, password_hash, role) values ($1,$2,$3,$4,'admin') returning id`,
    [org.id, data.data.email, data.data.name, await bcrypt.hash(data.data.password, 10)]);
  if (fd.get("sample") === "on") await seedOrgData(sql, org.id, [user.id, user.id, user.id]);
  await createSession({ uid: user.id, org: org.id, role: "admin", name: data.data.name, email: data.data.email });
  redirect("/app");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function setLocaleAction(fd: FormData) {
  const lang = fd.get("lang") === "en" ? "en" : "ar";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}

// ---------------- items ----------------
export async function saveItemAction(_: Result, fd: FormData): Promise<Result> {
  const s = await requirePermission("editCatalog");
  const id = str(fd.get("id"));
  const vals = [str(fd.get("sku")), str(fd.get("name_ar")), str(fd.get("name_en")), str(fd.get("unit")) || "kg", str(fd.get("category"))];
  if (!vals[1]) return { error: "Arabic name is required" };
  if (id) await q(`update items set sku=$3, name_ar=$4, name_en=$5, unit=$6, category=$7 where org_id=$1 and id=$2`, [s.org, id, ...vals]);
  else await q(`insert into items (org_id, sku, name_ar, name_en, unit, category) values ($1,$2,$3,$4,$5,$6)`, [s.org, ...vals]);
  revalidatePath("/app/items");
  return { ok: true };
}
export async function quickCreateItem(name: string, unit = "kg") {
  const s = await requirePermission("editCatalog");
  const isAr = /[؀-ۿ]/.test(name);
  const [row] = await q<{ id: string }>(`insert into items (org_id, name_ar, name_en, unit) values ($1,$2,$3,$4) returning id`,
    [s.org, name, isAr ? null : name, unit]);
  revalidatePath("/app/items");
  return row.id;
}
export async function deleteItemAction(fd: FormData) {
  const s = await requirePermission("editCatalog");
  await q(`delete from items where org_id=$1 and id=$2 and not exists (select 1 from po_lines where item_id = $2)`, [s.org, String(fd.get("id"))]);
  revalidatePath("/app/items");
}

// ---------------- suppliers ----------------
export async function saveSupplierAction(_: Result, fd: FormData): Promise<Result> {
  const s = await requirePermission("editCatalog");
  const id = str(fd.get("id"));
  const vals = [str(fd.get("name")), str(fd.get("contact_name")), str(fd.get("phone")), str(fd.get("email")), str(fd.get("city")),
    str(fd.get("payment_terms")), numOr(fd.get("lead_time_days")), numOr(fd.get("rating")), str(fd.get("notes"))];
  if (!vals[0]) return { error: "Name is required" };
  if (id) await q(`update suppliers set name=$3, contact_name=$4, phone=$5, email=$6, city=$7, payment_terms=$8, lead_time_days=$9, rating=$10, notes=$11 where org_id=$1 and id=$2`, [s.org, id, ...vals]);
  else await q(`insert into suppliers (org_id, name, contact_name, phone, email, city, payment_terms, lead_time_days, rating, notes) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [s.org, ...vals]);
  revalidatePath("/app/suppliers");
  return { ok: true };
}
export async function deleteSupplierAction(fd: FormData) {
  const s = await requirePermission("editCatalog");
  await q(`delete from suppliers where org_id=$1 and id=$2 and not exists (select 1 from purchase_orders where supplier_id = $2)`, [s.org, String(fd.get("id"))]);
  revalidatePath("/app/suppliers");
}

// ---------------- quotes ----------------
const QuoteInput = z.object({
  id: z.string().uuid().nullable().optional(),
  supplier_id: z.string().uuid(),
  ref: z.string().nullable().optional(),
  quote_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valid_until: z.string().nullable().optional(),
  delivery_date: z.string().nullable().optional(),
  payment_terms: z.string().nullable().optional(),
  delivery_fee: z.coerce.number().min(0).default(0),
  notes: z.string().nullable().optional(),
  source: z.enum(["manual", "whatsapp", "csv"]).default("manual"),
  lines: z.array(z.object({ item_id: z.string().uuid(), qty: z.coerce.number().positive(), unit_price: z.coerce.number().min(0) })).min(1),
});
export async function saveQuoteAction(input: z.input<typeof QuoteInput>): Promise<Result & { id?: string }> {
  const s = await requirePermission("editQuotes");
  const parsed = QuoteInput.safeParse(input);
  if (!parsed.success) return { error: "Choose a supplier and add at least one priced line." };
  const d = parsed.data;
  if (!(await one(`select 1 from suppliers where org_id=$1 and id=$2`, [s.org, d.supplier_id]))) return { error: "Unknown supplier" };
  const itemIds = [...new Set(d.lines.map((l) => l.item_id))];
  const owned = await q(`select id from items where org_id=$1 and id = any($2::uuid[])`, [s.org, itemIds]);
  if (owned.length !== itemIds.length) return { error: "Unknown item" };
  const id = d.id || randomUUID();
  const nul = (v?: string | null) => (v ? v : null);
  const head = [id, s.org, d.supplier_id, nul(d.ref), d.quote_date, nul(d.valid_until), nul(d.delivery_date), nul(d.payment_terms), d.delivery_fee, nul(d.notes), d.source, s.uid];
  await sql.transaction((tx) => [
    d.id
      ? tx.query(`update quotes set supplier_id=$3, ref=$4, quote_date=$5, valid_until=$6, delivery_date=$7, payment_terms=$8, delivery_fee=$9, notes=$10 where id=$1 and org_id=$2`, head.slice(0, 10))
      : tx.query(`insert into quotes (id, org_id, supplier_id, ref, quote_date, valid_until, delivery_date, payment_terms, delivery_fee, notes, source, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, head),
    tx.query(`delete from quote_lines where quote_id = $1`, [id]),
    tx.query(`insert into quote_lines (quote_id, item_id, qty, unit_price) select $1, x.item_id, x.qty, x.unit_price from json_to_recordset($2::json) as x(item_id uuid, qty numeric, unit_price numeric)`,
      [id, JSON.stringify(d.lines)]),
  ]);
  await log(s, "quote", id, d.id ? "updated" : "created", { source: d.source });
  revalidatePath("/app", "layout");
  return { ok: true, id };
}
export async function deleteQuoteAction(fd: FormData) {
  const s = await requirePermission("editQuotes");
  await q(`delete from quotes where org_id=$1 and id=$2`, [s.org, String(fd.get("id"))]);
  revalidatePath("/app", "layout");
  redirect("/app/quotes");
}
export async function parseQuoteAction(message: string): Promise<ParsedQuote | { error: string }> {
  const s = await requirePermission("editQuotes");
  if (!message.trim()) return { error: "Paste a message first" };
  const catalog = await q<{ id: string; name_ar: string; name_en: string | null; sku: string | null; unit: string }>(
    `select id, name_ar, name_en, sku, unit from items where org_id = $1`, [s.org]);
  return parseQuote(message.slice(0, 6000), catalog);
}

// ---------------- purchase orders ----------------
async function nextPoNumber(org: string) {
  const [r] = await q<{ n: number }>(`select coalesce(max(nullif(regexp_replace(number, '\\D', '', 'g'), '')::int), 1000) + 1 as n from purchase_orders where org_id = $1`, [org]);
  return `PO-${r.n}`;
}
const OrderInput = z.object({
  lines: z.array(z.object({ item_id: z.string().uuid(), supplier_id: z.string().uuid(), qty: z.coerce.number().positive() })).min(1),
  notes: z.string().nullable().optional(),
});
/** Creates one draft PO per supplier using the latest offers; baseline = average of all current offers. */
export async function createOrdersAction(input: z.input<typeof OrderInput>): Promise<Result & { ids?: string[] }> {
  const s = await requirePermission("createOrder");
  const d = OrderInput.safeParse(input);
  if (!d.success) return { error: "Choose at least one item with a quantity." };
  const offers = await latestOffers(s.org, true);
  const find = (i: string, sp: string) => offers.find((o) => o.item_id === i && o.supplier_id === sp);
  const avg = (i: string) => {
    const valid = offers.filter((o) => o.item_id === i && (!o.valid_until || o.valid_until >= new Date().toISOString().slice(0, 10)));
    const set = valid.length ? valid : offers.filter((o) => o.item_id === i);
    return set.reduce((a, o) => a + o.unit_price, 0) / Math.max(set.length, 1);
  };
  const bySupplier = new Map<string, { item_id: string; qty: number; unit_price: number; baseline_price: number }[]>();
  for (const l of d.data.lines) {
    const o = find(l.item_id, l.supplier_id);
    if (!o) return { error: "One of the selected suppliers has no quote for that item." };
    const arr = bySupplier.get(l.supplier_id) || [];
    arr.push({ item_id: l.item_id, qty: l.qty, unit_price: o.unit_price, baseline_price: Math.max(avg(l.item_id), o.unit_price) });
    bySupplier.set(l.supplier_id, arr);
  }
  const ids: string[] = [];
  for (const [supplierId, lines] of bySupplier) {
    const sup = await one<{ payment_terms: string | null; lead_time_days: number | null }>(`select payment_terms, lead_time_days from suppliers where id=$1 and org_id=$2`, [supplierId, s.org]);
    if (!sup) return { error: "Unknown supplier" };
    const total = lines.reduce((a, l) => a + l.qty * l.unit_price, 0);
    const baseline = lines.reduce((a, l) => a + l.qty * l.baseline_price, 0);
    const offerDates = lines.map((l) => find(l.item_id, supplierId)?.delivery_date).filter(Boolean) as string[];
    const latest = offerDates.sort().at(-1);
    const expected = latest && latest >= new Date().toISOString().slice(0, 10)
      ? latest
      : new Date(Date.now() + (sup.lead_time_days ?? 2) * 86400000).toISOString().slice(0, 10);
    const id = randomUUID();
    const number = await nextPoNumber(s.org);
    await sql.transaction((tx) => [
      tx.query(`insert into purchase_orders (id, org_id, number, supplier_id, status, expected_delivery, payment_terms, notes, total, baseline_total, created_by) values ($1,$2,$3,$4,'draft',$5,$6,$7,$8,$9,$10)`,
        [id, s.org, number, supplierId, expected, sup.payment_terms, d.data.notes || null, total.toFixed(2), baseline.toFixed(2), s.uid]),
      tx.query(`insert into po_lines (po_id, item_id, qty, unit_price, baseline_price) select $1, x.item_id, x.qty, x.unit_price, x.baseline_price from json_to_recordset($2::json) as x(item_id uuid, qty numeric, unit_price numeric, baseline_price numeric)`,
        [id, JSON.stringify(lines)]),
    ]);
    await log(s, "order", id, "created", { number });
    ids.push(id);
  }
  revalidatePath("/app", "layout");
  return { ok: true, ids };
}

type Transition = "submit" | "approve" | "reject" | "send" | "deliver" | "cancel";
export async function orderTransitionAction(fd: FormData) {
  const s = await requireSession();
  const id = String(fd.get("id"));
  const action = String(fd.get("op")) as Transition;
  const note = str(fd.get("note"));
  const po = await one<{ status: string; total: string; created_by: string | null; number: string }>(
    `select status, total, created_by, number from purchase_orders where org_id=$1 and id=$2`, [s.org, id]);
  if (!po) return;
  const org = await one<{ approval_threshold: string }>(`select approval_threshold from orgs where id=$1`, [s.org]);
  const rules: Record<Transition, { from: string[]; allowed: boolean }> = {
    submit: { from: ["draft", "rejected"], allowed: can(s.role, "createOrder") },
    approve: { from: ["pending"], allowed: can(s.role, "approveOrder") && (s.role === "admin" || po.created_by !== s.uid) },
    reject: { from: ["pending"], allowed: can(s.role, "approveOrder") },
    send: { from: ["approved"], allowed: can(s.role, "createOrder") },
    deliver: { from: ["sent", "approved"], allowed: can(s.role, "trackDelivery") },
    cancel: { from: ["draft", "pending", "approved", "rejected"], allowed: can(s.role, "createOrder") || s.role === "admin" },
  };
  const r = rules[action];
  // Stale or unauthorised clicks (e.g. two approvers at once) just refresh the page instead of crashing it.
  if (!r || !r.allowed || !r.from.includes(po.status)) { revalidatePath(`/app/orders/${id}`); return; }

  let logged: string = action;
  if (action === "submit") {
    const needs = Number(po.total) >= Number(org?.approval_threshold ?? 0);
    if (needs) await q(`update purchase_orders set status='pending', decision_note=null where id=$1`, [id]);
    else { await q(`update purchase_orders set status='approved', approved_at=now(), approved_by=null where id=$1`, [id]); logged = "auto_approved"; }
  } else if (action === "approve") {
    await q(`update purchase_orders set status='approved', approved_by=$2, approved_at=now(), decision_note=$3 where id=$1`, [id, s.uid, note]);
  } else if (action === "reject") {
    await q(`update purchase_orders set status='rejected', approved_by=$2, approved_at=now(), decision_note=$3 where id=$1`, [id, s.uid, note]);
  } else if (action === "send") {
    await q(`update purchase_orders set status='sent' where id=$1`, [id]);
  } else if (action === "deliver") {
    const at = str(fd.get("delivered_at")) || new Date().toISOString().slice(0, 10);
    await q(`update purchase_orders set status='delivered', delivered_at=$2 where id=$1`, [id, at]);
  } else if (action === "cancel") {
    await q(`update purchase_orders set status='cancelled' where id=$1`, [id]);
  }
  await log(s, "order", id, logged, { number: po.number, ...(note ? { note } : {}) });
  revalidatePath("/app", "layout");
}

export async function updateOrderAction(fd: FormData) {
  const s = await requirePermission("createOrder");
  const id = String(fd.get("id"));
  const po = await one<{ status: string }>(`select status from purchase_orders where org_id=$1 and id=$2`, [s.org, id]);
  if (!po || !["draft", "rejected"].includes(po.status)) throw new Error("FORBIDDEN");
  const lines = await q<{ id: string; unit_price: string; baseline_price: string }>(`select id, unit_price, baseline_price from po_lines where po_id=$1`, [id]);
  for (const l of lines) {
    const qty = numOr(fd.get(`qty_${l.id}`));
    if (qty != null && qty > 0) await q(`update po_lines set qty=$2 where id=$1`, [l.id, qty]);
  }
  await q(`update purchase_orders p set expected_delivery=coalesce($2, expected_delivery), notes=$3,
      total=(select coalesce(sum(qty*unit_price),0) from po_lines where po_id=p.id),
      baseline_total=(select coalesce(sum(qty*baseline_price),0) from po_lines where po_id=p.id) where id=$1`,
    [id, str(fd.get("expected_delivery")), str(fd.get("notes"))]);
  revalidatePath(`/app/orders/${id}`);
}

// ---------------- team & org ----------------
export async function updateOrgAction(_: Result, fd: FormData): Promise<Result> {
  const s = await requirePermission("manageTeam");
  await q(`update orgs set name=$2, currency=$3, approval_threshold=$4 where id=$1`,
    [s.org, str(fd.get("name")) || "—", (str(fd.get("currency")) || "SAR").toUpperCase().slice(0, 3), numOr(fd.get("approval_threshold"), 0)]);
  revalidatePath("/app", "layout");
  return { ok: true };
}
export async function addMemberAction(_: Result, fd: FormData): Promise<Result> {
  const s = await requirePermission("manageTeam");
  const email = (str(fd.get("email")) || "").toLowerCase();
  const role = String(fd.get("role"));
  const password = String(fd.get("password") || "");
  if (!z.string().email().safeParse(email).success || !ROLES.includes(role as Role) || password.length < 8)
    return { error: "Enter a valid email, a role and a temporary password of 8+ characters." };
  if (await one(`select 1 from users where email=$1`, [email])) return { error: "emailTaken" };
  await q(`insert into users (org_id, email, name, password_hash, role) values ($1,$2,$3,$4,$5)`,
    [s.org, email, str(fd.get("name")) || email.split("@")[0], await bcrypt.hash(password, 10), role]);
  await log(s, "user", null, "member_added", { email, role });
  revalidatePath("/app/settings");
  return { ok: true };
}
export async function updateMemberRoleAction(fd: FormData) {
  const s = await requirePermission("manageTeam");
  const id = String(fd.get("id"));
  const role = String(fd.get("role"));
  if (id === s.uid || !ROLES.includes(role as Role)) return;
  await q(`update users set role=$3 where org_id=$1 and id=$2`, [s.org, id, role]);
  revalidatePath("/app/settings");
}
export async function removeMemberAction(fd: FormData) {
  const s = await requirePermission("manageTeam");
  const id = String(fd.get("id"));
  if (id === s.uid) return;
  await q(`delete from users where org_id=$1 and id=$2`, [s.org, id]);
  revalidatePath("/app/settings");
}

// ---------------- CSV import ----------------
export async function importCsvAction(_: Result, fd: FormData): Promise<Result> {
  const s = await requirePermission("importData");
  const entity = String(fd.get("entity"));
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file" };
  const { data } = Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
  let n = 0;
  if (entity === "items") {
    const rows = data.filter((r) => r.name_ar || r.name_en).map((r) => ({ sku: r.sku || null, name_ar: r.name_ar || r.name_en, name_en: r.name_en || null, unit: r.unit || "kg", category: r.category || null }));
    if (rows.length) await q(`insert into items (org_id, sku, name_ar, name_en, unit, category) select $1, x.sku, x.name_ar, x.name_en, x.unit, x.category from json_to_recordset($2::json) as x(sku text, name_ar text, name_en text, unit text, category text)`, [s.org, JSON.stringify(rows)]);
    n = rows.length;
  } else if (entity === "suppliers") {
    const rows = data.filter((r) => r.name).map((r) => ({ name: r.name, contact_name: r.contact_name || null, phone: r.phone || null, email: r.email || null, city: r.city || null, payment_terms: r.payment_terms || null, lead_time_days: r.lead_time_days ? Number(r.lead_time_days) : null }));
    if (rows.length) await q(`insert into suppliers (org_id, name, contact_name, phone, email, city, payment_terms, lead_time_days) select $1, x.name, x.contact_name, x.phone, x.email, x.city, x.payment_terms, x.lead_time_days from json_to_recordset($2::json) as x(name text, contact_name text, phone text, email text, city text, payment_terms text, lead_time_days int)`, [s.org, JSON.stringify(rows)]);
    n = rows.length;
  } else if (entity === "quotes") {
    // columns: supplier, item (arabic or english name or sku), unit_price, qty, quote_date, valid_until, delivery_date, payment_terms
    const suppliers = await q<{ id: string; name: string }>(`select id, name from suppliers where org_id=$1`, [s.org]);
    const items = await q<{ id: string; name_ar: string; name_en: string | null; sku: string | null }>(`select id, name_ar, name_en, sku from items where org_id=$1`, [s.org]);
    const key = (v: string) => v.trim().toLowerCase();
    const groups = new Map<string, { supplier_id: string; quote_date: string; valid_until: string | null; delivery_date: string | null; payment_terms: string | null; lines: { item_id: string; qty: number; unit_price: number }[] }>();
    for (const r of data) {
      const sup = suppliers.find((x) => key(x.name) === key(r.supplier || ""));
      const it = items.find((x) => [x.name_ar, x.name_en, x.sku].filter(Boolean).some((v) => key(v!) === key(r.item || "")));
      const price = Number(r.unit_price);
      if (!sup || !it || isNaN(price)) continue;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(r.quote_date || "") ? r.quote_date : new Date().toISOString().slice(0, 10);
      const g = groups.get(sup.id + date) || { supplier_id: sup.id, quote_date: date, valid_until: r.valid_until || null, delivery_date: r.delivery_date || null, payment_terms: r.payment_terms || null, lines: [] };
      g.lines.push({ item_id: it.id, qty: Number(r.qty) || 1, unit_price: price });
      groups.set(sup.id + date, g);
    }
    for (const g of groups.values()) {
      const res = await saveQuoteAction({ ...g, source: "csv" });
      if (res.ok) n += g.lines.length;
    }
  } else return { error: "Unknown import type" };
  revalidatePath("/app", "layout");
  return { ok: true, message: String(n) };
}
