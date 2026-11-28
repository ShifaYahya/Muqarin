// Sample data generator shared by `npm run db:seed` and the in-app "start with sample data" option.
// Plain ESM so both Node scripts and Next.js can import it.
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const ITEMS = [
  ["VEG-001", "طماطم", "Tomatoes", "kg", "خضار", 4.4, 0.18],
  ["VEG-002", "بصل أحمر", "Red onions", "kg", "خضار", 3.1, 0.1],
  ["VEG-003", "بطاطس", "Potatoes", "kg", "خضار", 3.6, 0.08],
  ["VEG-004", "خس روماني", "Romaine lettuce", "pc", "خضار", 2.9, 0.12],
  ["VEG-005", "ليمون", "Lemons", "kg", "خضار", 6.8, 0.15],
  ["MEA-001", "صدور دجاج", "Chicken breast", "kg", "لحوم ودواجن", 21.5, 0.06],
  ["MEA-002", "لحم غنم", "Lamb", "kg", "لحوم ودواجن", 47, 0.05],
  ["MEA-003", "بيض", "Eggs (tray of 30)", "tray", "لحوم ودواجن", 17.5, 0.07],
  ["DRY-001", "أرز بسمتي ١٠ كجم", "Basmati rice 10kg", "bag", "مواد جافة", 66, 0.04],
  ["DRY-002", "طحين ٤٥ كجم", "Flour 45kg", "bag", "مواد جافة", 84, 0.03],
  ["DRY-003", "سكر ١٠ كجم", "Sugar 10kg", "bag", "مواد جافة", 41, 0.03],
  ["DRY-004", "زيت دوار الشمس ١٨ لتر", "Sunflower oil 18L", "tin", "مواد جافة", 93, 0.06],
  ["DAI-001", "جبن موزاريلا", "Mozzarella", "kg", "ألبان", 31, 0.05],
  ["DAI-002", "حليب طازج", "Fresh milk", "L", "ألبان", 5.9, 0.03],
  ["SPI-001", "كمون مطحون", "Ground cumin", "kg", "توابل", 37, 0.05],
  ["PKG-001", "علب تغليف ورقية", "Paper takeaway boxes (100)", "pack", "تغليف", 24, 0.04],
];

// name, contact, phone, city, terms, lead, rating, price factor, categories, delivery fee
const SUPPLIERS = [
  ["مؤسسة الوادي للخضار والفواكه", "أبو فهد", "+966 55 412 7781", "الرياض", "آجل ١٥ يوم", 1, 4.6, 0.97, ["خضار"], 0],
  ["أسواق الريف المركزية", "ماجد الحربي", "+966 50 228 9034", "جدة", "آجل ٣٠ يوم", 2, 4.1, 1.0, ["خضار", "ألبان", "مواد جافة", "لحوم ودواجن"], 60],
  ["شركة نخيل للدواجن", "سلطان القحطاني", "+966 54 901 2210", "الرياض", "نقداً عند الاستلام", 1, 4.4, 0.98, ["لحوم ودواجن", "ألبان"], 0],
  ["مجموعة الخليج للمواد الغذائية", "ريم الشمري", "+966 53 677 4512", "الدمام", "آجل ٤٥ يوم", 4, 3.9, 1.04, ["مواد جافة", "ألبان", "لحوم ودواجن", "تغليف", "خضار"], 120],
  ["مطاحن ومخابز السنبلة", "حسن الزهراني", "+966 56 310 8820", "الرياض", "آجل ٣٠ يوم", 3, 4.3, 0.95, ["مواد جافة", "تغليف"], 40],
  ["بيت التوابل والتغليف", "ليلى المطيري", "+966 59 145 6602", "الخبر", "آجل ١٥ يوم", 5, 4.0, 1.02, ["توابل", "تغليف", "مواد جافة"], 35],
];

export const DEMO_PASSWORD = "Muqarin@2026";
export const DEMO_USERS = [
  ["admin@muqarin.app", "سارة العتيبي", "admin"],
  ["buyer@muqarin.app", "خالد الدوسري", "buyer"],
  ["approver@muqarin.app", "نورة السبيعي", "approver"],
  ["viewer@muqarin.app", "عمر الغامدي", "viewer"],
];

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const r2 = (n) => Math.round(n * 100) / 100;

async function insertRows(sql, table, rows) {
  if (!rows.length) return;
  // json_populate_recordset lets us bulk insert in a single HTTP round-trip.
  await sql.query(`insert into ${table} select * from json_populate_recordset(null::${table}, $1::json)`, [
    JSON.stringify(rows),
  ]);
}

/**
 * Seeds catalog, suppliers, 6 months of quotes and purchase orders into an org.
 * @param {any} sql neon sql client
 * @param {string} orgId
 * @param {string[]} userIds [admin, buyer, approver]
 */
export async function seedOrgData(sql, orgId, userIds) {
  const rand = rng(2026);
  const now = new Date();
  const created = now.toISOString();
  const [adminId, buyerId, approverId] = userIds;

  const items = ITEMS.map(([sku, ar, en, unit, cat, base, vol]) => ({
    id: randomUUID(), org_id: orgId, sku, name_ar: ar, name_en: en, unit, category: cat, created_at: created, _base: base, _vol: vol,
  }));
  const suppliers = SUPPLIERS.map(([name, contact, phone, city, terms, lead, rating, factor, cats, fee]) => ({
    id: randomUUID(), org_id: orgId, name, contact_name: contact, phone, email: null, city, payment_terms: terms,
    lead_time_days: lead, rating, notes: null, created_at: created, _factor: factor, _cats: cats, _fee: fee,
  }));

  const quotes = [];
  const lines = [];
  const priceAt = (item, sup, weeksAgo) => {
    // Gentle inflation over time, seasonal swing for produce, per-supplier noise.
    const trend = 1 - weeksAgo * 0.0035;
    const season = item.category === "خضار" ? 1 + Math.sin((26 - weeksAgo) / 4) * item._vol * 0.6 : 1;
    const noise = 1 + (rand() - 0.5) * item._vol * 0.5;
    return r2(item._base * sup._factor * trend * season * noise);
  };

  suppliers.forEach((sup, si) => {
    const supItems = items.filter((it) => sup._cats.includes(it.category));
    for (let w = 26 - si; w >= 0; w -= 3) {
      const qd = addDays(now, -w * 7 - Math.floor(rand() * 3));
      const q = {
        id: randomUUID(), org_id: orgId, supplier_id: sup.id, ref: `Q-${qd.getFullYear()}${String(qd.getMonth() + 1).padStart(2, "0")}-${si}${w}`,
        quote_date: iso(qd), valid_until: iso(addDays(qd, 21)), delivery_date: iso(addDays(qd, sup.lead_time_days + 1)),
        payment_terms: sup.payment_terms, delivery_fee: sup._fee, notes: null,
        source: rand() > 0.45 ? "whatsapp" : "manual", created_by: buyerId, created_at: qd.toISOString(),
      };
      quotes.push(q);
      supItems.forEach((it) => {
        if (rand() < 0.15) return; // suppliers don't always quote everything
        lines.push({ id: randomUUID(), quote_id: q.id, item_id: it.id, qty: Math.ceil(rand() * 40) + 5, unit_price: priceAt(it, sup, w) });
      });
    }
  });

  // Purchase orders built from the cheapest quote per item at a point in time.
  const pos = [];
  const poLines = [];
  const statuses = ["delivered", "delivered", "delivered", "delivered", "delivered", "delivered", "delivered", "sent", "sent", "approved", "pending", "pending", "rejected", "draft"];
  statuses.forEach((status, i) => {
    const weeksAgo = Math.max(0, Math.round((statuses.length - i) * 1.7) - 1);
    const sup = suppliers[i % suppliers.length];
    const supItems = items.filter((it) => sup._cats.includes(it.category)).slice(0, 3 + (i % 3));
    const created = addDays(now, -weeksAgo * 7);
    const expected = addDays(created, sup.lead_time_days + 1);
    let total = 0, baseline = 0;
    const id = randomUUID();
    supItems.forEach((it) => {
      const qty = Math.ceil(rand() * 30) + 10;
      const unit = priceAt(it, sup, weeksAgo);
      const base = r2(unit * (1.04 + rand() * 0.09));
      total += qty * unit; baseline += qty * base;
      poLines.push({ id: randomUUID(), po_id: id, item_id: it.id, qty, unit_price: unit, baseline_price: base });
    });
    const late = status === "delivered" && i % 3 === 0;
    pos.push({
      id, org_id: orgId, number: `PO-${String(1001 + i)}`, supplier_id: sup.id, status,
      expected_delivery: iso(expected), delivered_at: status === "delivered" ? iso(addDays(expected, late ? 2 : 0)) : null,
      payment_terms: sup.payment_terms, notes: null, total: r2(total), baseline_total: r2(baseline),
      created_by: buyerId, approved_by: ["delivered", "sent", "approved", "rejected"].includes(status) ? approverId : null,
      approved_at: ["delivered", "sent", "approved", "rejected"].includes(status) ? addDays(created, 0.2).toISOString() : null,
      decision_note: status === "rejected" ? "السعر أعلى من عرض الوادي، يرجى إعادة التفاوض" : null,
      created_at: created.toISOString(),
    });
  });

  const strip = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith("_"))));
  await insertRows(sql, "items", strip(items));
  await insertRows(sql, "suppliers", strip(suppliers));
  await insertRows(sql, "quotes", quotes);
  await insertRows(sql, "quote_lines", lines);
  await insertRows(sql, "purchase_orders", pos);
  await insertRows(sql, "po_lines", poLines);
  await insertRows(sql, "activity", [
    { id: randomUUID(), org_id: orgId, user_id: adminId, entity: "org", entity_id: orgId, action: "seeded", meta: {}, created_at: created },
  ]);
  return { items: items.length, suppliers: suppliers.length, quotes: quotes.length, lines: lines.length, orders: pos.length };
}

/** Creates (or recreates) the public demo workspace with four role accounts. */
export async function seedDemo(sql) {
  const demoOrg = `(select org_id from users where email = '${DEMO_USERS[0][0]}')`;
  // Orders reference items/suppliers without cascade, so clear them before the org.
  await sql.query(`delete from purchase_orders where org_id in ${demoOrg}`);
  await sql.query(`delete from orgs where id in ${demoOrg}`);
  const [{ id: orgId }] = await sql.query(
    `insert into orgs (name, currency, approval_threshold) values ($1, 'SAR', 5000) returning id`,
    ["مطاعم سُفرة"]
  );
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const ids = [];
  for (const [email, name, role] of DEMO_USERS) {
    const [{ id }] = await sql.query(
      `insert into users (org_id, email, name, password_hash, role) values ($1,$2,$3,$4,$5) returning id`,
      [orgId, email, name, hash, role]
    );
    ids.push(id);
  }
  return { orgId, ...(await seedOrgData(sql, orgId, ids)) };
}
