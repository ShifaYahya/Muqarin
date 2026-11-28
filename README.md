# مُقارِن · Muqarin

**Arabic-first supplier-quote comparison and procurement tracker** for restaurants, retailers and contractors who receive supplier prices over WhatsApp.

Paste a supplier's WhatsApp message → Muqarin extracts items and prices (free AI model, with a built-in Arabic/English rule parser as fallback) → compare every supplier side by side → generate purchase orders → approval workflow → delivery tracking → see how much you saved.

---

## Features

| Area | What it does |
|---|---|
| **Item catalog** | Arabic + English names, SKU, unit, category. CSV import/export. |
| **Supplier database** | Contact, WhatsApp link, payment terms, lead time, rating, **on-time delivery rate** computed from real deliveries. |
| **Quote entry** | Paste a WhatsApp message (Arabic-Indic digits, `٤٫٢٠`, `بكرة`, `آجل ١٥ يوم` all understood) or type lines manually. Unknown products can be created in one click. CSV bulk import. |
| **Side-by-side comparison** | Latest valid price per supplier per item, best price highlighted, price-position marker, spread %, delivery dates & terms, basket totals, *split-best* vs *single-supplier* strategies. |
| **Price history** | Recharts line chart per item across suppliers, min/avg/max and 90-day change. Dashboard price alerts when best price rises >5 %. |
| **Purchase orders** | One PO per supplier generated from the comparison, editable drafts, printable **PDF** (A4, Arabic-correct via the browser's print-to-PDF), "send on WhatsApp" with a pre-filled summary. |
| **Approval workflow** | `draft → pending → approved → sent → delivered` (+ rejected / cancelled). Orders above the business's approval limit need an approver; below it they're auto-approved. Approvers can't sign off their own orders. Full audit trail. |
| **Delivery tracking** | Overdue / due today / upcoming, confirm receipt, on-time vs. late history. |
| **Cost-saving dashboard** | Saved this year vs. baseline (average of competing quotes), saving rate, monthly savings chart, spend by supplier, activity feed. |
| **Roles & permissions** | `admin`, `buyer`, `approver`, `viewer` — enforced on the server for every action and every query is scoped to the user's organization. |
| **Bilingual UI** | Arabic (RTL, default) and English (LTR), switchable anywhere. |
| **CSV** | Import items, suppliers, quotes; export items, suppliers, quotes, orders (UTF-8 BOM so Excel shows Arabic correctly). |

## Stack (100 % free tier)

- **Next.js 15** (App Router, Server Actions) + React 19 + TypeScript
- **Tailwind CSS v4**, Readex Pro + Reem Kufi fonts, lucide icons
- **Recharts** for charts
- **Neon Postgres** (free tier) via `@neondatabase/serverless`
- Auth: email + password (bcrypt) with signed JWT session cookies (`jose`)
- AI quote parsing: **Pollinations** (free, no key) by default → optional OpenRouter / Groq free models → built-in rule parser fallback
- Hosting: **Vercel** (hobby)

## Demo accounts

Click **"جرّب الحساب التجريبي / Try the demo"** on the home page, or sign in with password `Muqarin@2026`:

| Email | Role |
|---|---|
| `admin@muqarin.app` | Admin — everything incl. team & settings |
| `buyer@muqarin.app` | Buyer — catalog, quotes, create/submit/send POs, confirm deliveries |
| `approver@muqarin.app` | Approver — approve / reject POs |
| `viewer@muqarin.app` | Viewer — read-only |

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill DATABASE_URL and AUTH_SECRET
npm run db:migrate           # creates tables (idempotent)
npm run db:seed              # creates/refreshes the demo workspace
npm run dev                  # http://localhost:3000
```

Get a free database at [neon.com](https://neon.com) (or instantly with `npx neon-new`), and generate a secret with `openssl rand -hex 32`.

## Environment variables

| Name | Required | Notes |
|---|---|---|
| `DATABASE_URL` | ✅ | Neon Postgres connection string (pooled `-pooler` host recommended). |
| `AUTH_SECRET` | recommended | 32+ random bytes, signs session cookies. If unset, a key is derived from `DATABASE_URL`. |
| `OPENROUTER_API_KEY` | – | Use an OpenRouter model (default `meta-llama/llama-3.3-70b-instruct:free`, override with `OPENROUTER_MODEL`). |
| `GROQ_API_KEY` | – | Use Groq (`GROQ_MODEL`, default `llama-3.3-70b-versatile`). |
| `DISABLE_FREE_AI` | – | Set to `1` to skip the keyless Pollinations model and use only keyed providers / rules. |

To move to a paid model later, add `OPENROUTER_API_KEY` and set `OPENROUTER_MODEL` to any model id — no code changes.

## Deploy to Vercel

1. Import the GitHub repo in Vercel (framework: Next.js, no build settings needed).
2. Add `DATABASE_URL` (and optionally `AUTH_SECRET`) under **Settings → Environment Variables**, then redeploy.
3. Run `npm run db:migrate && npm run db:seed` once from your machine against the same `DATABASE_URL`.
4. Every push to `main` redeploys automatically.

## Project layout

```
db/schema.sql              Postgres schema (orgs, users, items, suppliers, quotes, quote_lines,
                           purchase_orders, po_lines, activity)
scripts/migrate.mjs        applies schema
scripts/seed.mjs           demo workspace (16 items, 6 suppliers, 6 months of quotes, 14 POs)
src/lib/                   db, auth, permissions, i18n dictionaries, data queries, quote parser, seed
src/app/actions.ts         all server actions (auth, CRUD, quotes, PO workflow, team, CSV import)
src/app/app/*              authenticated app pages
src/app/print/orders/[id]  printable purchase order (PDF)
src/app/api/export/*       CSV exports
src/components/            UI kit, compare matrix, quote editor, charts, forms
```

## CSV formats

- **items**: `sku,name_ar,name_en,unit,category`
- **suppliers**: `name,contact_name,phone,email,city,payment_terms,lead_time_days`
- **quotes**: `supplier,item,unit_price,qty,quote_date,valid_until,delivery_date,payment_terms` — `supplier` must match a supplier name, `item` an Arabic/English name or SKU. Rows with the same supplier and date become one quote.

Templates can be downloaded from each import dialog.

## Security notes

- Every query filters by the session's `org_id`; IDs from the client are re-checked against the org before writes.
- Role checks run server-side in each server action (`requirePermission`), not just in the UI.
- Passwords are hashed with bcrypt; sessions are HTTP-only, `SameSite=Lax`, `Secure` in production.
