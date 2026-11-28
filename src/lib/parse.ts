import "server-only";
import { z } from "zod";

export type CatalogItem = { id: string; name_ar: string; name_en: string | null; sku: string | null; unit: string };
export type ParsedLine = { text: string; item_id: string | null; qty: number; unit_price: number; confidence: number };
export type ParsedQuote = {
  lines: ParsedLine[];
  payment_terms: string | null;
  delivery_date: string | null;
  delivery_fee: number;
  engine: string;
};

// ---------- normalisation ----------
const DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};
export function normDigits(s: string) {
  return s.replace(/[٠-٩۰-۹]/g, (d) => DIGITS[d]).replace(/٫/g, ".").replace(/[،٬]/g, ",");
}
function normAr(s: string) {
  return normDigits(s)
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // tashkeel + tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/^ال|\sال/g, " ")
    .replace(/[^\p{L}\p{N}\s.]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const tokens = (s: string) => normAr(s).split(" ").filter((w) => w.length > 1 && !/^\d/.test(w));

function matchItem(text: string, catalog: CatalogItem[]): { id: string | null; score: number } {
  const tt = tokens(text);
  if (!tt.length) return { id: null, score: 0 };
  let best: { id: string | null; score: number } = { id: null, score: 0 };
  for (const it of catalog) {
    const names = [it.name_ar, it.name_en || "", it.sku || ""];
    for (const n of names) {
      const nt = tokens(n);
      if (!nt.length) continue;
      let hit = 0;
      for (const w of nt) if (tt.some((x) => x === w || (w.length > 3 && (x.startsWith(w) || w.startsWith(x))))) hit++;
      const score = hit / nt.length;
      if (score > best.score) best = { id: it.id, score };
    }
  }
  return best.score >= 0.5 ? best : { id: null, score: best.score };
}

const CURRENCY = /(ريال|ر\.?س|رس|sar|sr|riyal|﷼|درهم|aed|دينار|kwd|جنيه|egp)/gi;
const UNIT_WORDS = /(للكيلو|الكيلو|كيلو|كجم|كغ|kg|kilo|للحبة|حبة|حبه|pcs?|piece|كرتون|كرتونة|ctn|carton|كيس|bag|تنكة|tin|لتر|ltr|l\b|طبق|tray|علبة|pack|بالجملة|سعر|بسعر|price|@|=|:|-)/gi;

function detectTerms(line: string): string | null {
  const l = normDigits(line);
  const m = l.match(/(آجل|اجل|net|credit)\s*(\d+)?\s*(يوم|days?)?/i);
  if (m) return m[2] ? (/[a-z]/i.test(m[1]) ? `Net ${m[2]}` : `آجل ${m[2]} يوم`) : m[0].trim();
  if (/(نقد|كاش|cash|cod|عند الاستلام)/i.test(l)) return /[a-z]/i.test(l) ? "Cash on delivery" : "نقداً عند الاستلام";
  return null;
}
function detectDelivery(line: string, today: Date): string | null {
  const l = normDigits(line);
  if (!/(توصيل|توريد|التسليم|deliver|delivery|يوصل|نوصل)/i.test(l)) return null;
  const add = (n: number) => new Date(today.getTime() + n * 86400000).toISOString().slice(0, 10);
  if (/(بكره|بكرة|غدا|غداً|tomorrow)/i.test(l)) return add(1);
  if (/(اليوم|today)/i.test(l)) return add(0);
  if (/(بعد بكر|after tomorrow)/i.test(l)) return add(2);
  const n = l.match(/(\d+)\s*(ايام|أيام|يوم|days?)/i);
  if (n) return add(Number(n[1]));
  const d = l.match(/(\d{4}-\d{2}-\d{2})/);
  return d ? d[1] : null;
}

/** Deterministic parser: works offline, handles Arabic & English WhatsApp-style lists. */
export function heuristicParse(message: string, catalog: CatalogItem[], today = new Date()): ParsedQuote {
  const out: ParsedQuote = { lines: [], payment_terms: null, delivery_date: null, delivery_fee: 0, engine: "rules" };
  for (const raw of message.split(/\n|؛|;/)) {
    const line = raw.trim();
    if (!line) continue;
    out.payment_terms ||= detectTerms(line);
    const dd = detectDelivery(line, today);
    if (dd) out.delivery_date ||= dd;

    const clean = normDigits(line);
    const nums = [...clean.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(",", ".")));
    if (/(توصيل|delivery|شحن|shipping)/i.test(clean) && nums.length && !matchItem(line, catalog).id) {
      if (/(رسوم|fee|ريال|sar|ر\.?س)/i.test(clean)) out.delivery_fee = nums[nums.length - 1];
      continue;
    }
    if (!nums.length || detectTerms(line) && nums.length === 1 && !matchItem(line, catalog).id) continue;

    // Price is the number next to a currency word, else the last number. A leading "x 20" / "20 كرتون" is quantity.
    let price = nums[nums.length - 1];
    const cur = clean.match(/(\d+(?:[.,]\d+)?)\s*(ريال|ر\.?س|sar|sr|riyal)/i);
    if (cur) price = Number(cur[1].replace(",", "."));
    let qty = 1;
    const q = clean.match(/(?:x|×|الكمية|qty)\s*(\d+(?:\.\d+)?)/i) || clean.match(/(\d+(?:\.\d+)?)\s*(كرتون|كيس|حبة|tins?|bags?|ctn|طبق)/i);
    if (q && Number(q[1]) !== price) qty = Number(q[1]);

    const text = line.replace(/[٠-٩۰-۹\d]+(?:[.,٫][٠-٩۰-۹\d]+)?/g, " ").replace(CURRENCY, " ").replace(UNIT_WORDS, " ").replace(/\s+/g, " ").trim();
    if (!text || text.length < 2) continue;
    const m = matchItem(text, catalog);
    out.lines.push({ text, item_id: m.id, qty, unit_price: price, confidence: Math.round(m.score * 100) / 100 });
  }
  return out;
}

// ---------- AI ----------
const AiSchema = z.object({
  lines: z.array(z.object({
    text: z.string(),
    item_id: z.string().nullable().optional(),
    qty: z.coerce.number().optional(),
    unit_price: z.coerce.number(),
  })),
  payment_terms: z.string().nullable().optional(),
  delivery_date: z.string().nullable().optional(),
  delivery_fee: z.coerce.number().nullable().optional(),
});

type Provider = { name: string; url: string; model: string; key?: string };
function providers(): Provider[] {
  const list: Provider[] = [];
  if (process.env.OPENROUTER_API_KEY) list.push({
    name: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions",
    model: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free", key: process.env.OPENROUTER_API_KEY,
  });
  if (process.env.GROQ_API_KEY) list.push({
    name: "Groq", url: "https://api.groq.com/openai/v1/chat/completions", model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile", key: process.env.GROQ_API_KEY,
  });
  if (process.env.DISABLE_FREE_AI !== "1") list.push({ name: "Pollinations (free)", url: "https://text.pollinations.ai/openai", model: "openai" });
  return list;
}

async function askAi(p: Provider, message: string, catalog: CatalogItem[], today: string) {
  const catalogText = catalog.map((c) => `${c.id} | ${c.name_ar} | ${c.name_en ?? ""} | ${c.unit}`).join("\n");
  const system =
    "You extract supplier price quotes from WhatsApp messages (Arabic or English) for a procurement app. " +
    "Return ONLY minified JSON: {\"lines\":[{\"text\":string,\"item_id\":string|null,\"qty\":number,\"unit_price\":number}],\"payment_terms\":string|null,\"delivery_date\":\"YYYY-MM-DD\"|null,\"delivery_fee\":number|null}. " +
    "Map each priced product to the catalog id when it is clearly the same product, else null. Convert Arabic-Indic digits. unit_price is price per catalog unit. " +
    `Today is ${today}. Resolve words like بكرة/tomorrow to a date. Do not invent lines.`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(p.url, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", ...(p.key ? { authorization: `Bearer ${p.key}` } : {}) },
      body: JSON.stringify({
        model: p.model,
        temperature: 0,
        messages: [
          { role: "system", content: system },
          { role: "user", content: `CATALOG (id | arabic | english | unit):\n${catalogText}\n\nMESSAGE:\n${message}` },
        ],
      }),
    });
    if (!res.ok) throw new Error(`${p.name} ${res.status}`);
    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const json = content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1);
    return AiSchema.parse(JSON.parse(json));
  } finally {
    clearTimeout(timer);
  }
}

export async function parseQuote(message: string, catalog: CatalogItem[]): Promise<ParsedQuote> {
  const today = new Date();
  const rules = heuristicParse(message, catalog, today);
  const ids = new Set(catalog.map((c) => c.id));
  for (const p of providers()) {
    try {
      const ai = await askAi(p, message, catalog, today.toISOString().slice(0, 10));
      const lines = ai.lines
        .filter((l) => Number.isFinite(l.unit_price) && l.unit_price >= 0)
        .map((l) => {
          const id = l.item_id && ids.has(l.item_id) ? l.item_id : matchItem(l.text, catalog).id;
          return { text: l.text, item_id: id, qty: l.qty && l.qty > 0 ? l.qty : 1, unit_price: l.unit_price, confidence: id ? 0.9 : 0 };
        });
      if (!lines.length) continue;
      return {
        lines,
        payment_terms: ai.payment_terms || rules.payment_terms,
        delivery_date: ai.delivery_date && /^\d{4}-\d{2}-\d{2}$/.test(ai.delivery_date) ? ai.delivery_date : rules.delivery_date,
        delivery_fee: ai.delivery_fee ?? rules.delivery_fee,
        engine: p.name,
      };
    } catch {
      // fall through to the next provider
    }
  }
  return rules;
}
