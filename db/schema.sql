-- Muqarin schema (PostgreSQL 15+, Neon / Supabase / any Postgres)
-- Idempotent: safe to run multiple times.

create extension if not exists pgcrypto;

create table if not exists orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'SAR',
  approval_threshold numeric(14,2) not null default 5000,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null default 'buyer' check (role in ('admin','buyer','approver','viewer')),
  created_at timestamptz not null default now()
);
create index if not exists users_org_idx on users(org_id);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  sku text,
  name_ar text not null,
  name_en text,
  unit text not null default 'kg',
  category text,
  created_at timestamptz not null default now()
);
create index if not exists items_org_idx on items(org_id);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  name text not null,
  contact_name text,
  phone text,
  email text,
  city text,
  payment_terms text,
  lead_time_days int,
  rating numeric(2,1),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists suppliers_org_idx on suppliers(org_id);

create table if not exists quotes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete cascade,
  ref text,
  quote_date date not null default current_date,
  valid_until date,
  delivery_date date,
  payment_terms text,
  delivery_fee numeric(14,2) not null default 0,
  notes text,
  source text not null default 'manual' check (source in ('manual','whatsapp','csv')),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists quotes_org_idx on quotes(org_id, quote_date desc);

create table if not exists quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references quotes(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  qty numeric(14,3) not null default 1,
  unit_price numeric(14,3) not null check (unit_price >= 0)
);
create index if not exists quote_lines_quote_idx on quote_lines(quote_id);
create index if not exists quote_lines_item_idx on quote_lines(item_id);

create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  number text not null,
  supplier_id uuid not null references suppliers(id),
  status text not null default 'draft'
    check (status in ('draft','pending','approved','rejected','sent','delivered','cancelled')),
  expected_delivery date,
  delivered_at date,
  payment_terms text,
  notes text,
  total numeric(14,2) not null default 0,
  baseline_total numeric(14,2) not null default 0,
  created_by uuid references users(id) on delete set null,
  approved_by uuid references users(id) on delete set null,
  approved_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  unique (org_id, number)
);
create index if not exists po_org_idx on purchase_orders(org_id, created_at desc);

create table if not exists po_lines (
  id uuid primary key default gen_random_uuid(),
  po_id uuid not null references purchase_orders(id) on delete cascade,
  item_id uuid not null references items(id),
  qty numeric(14,3) not null,
  unit_price numeric(14,3) not null,
  baseline_price numeric(14,3) not null
);
create index if not exists po_lines_po_idx on po_lines(po_id);

create table if not exists activity (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  entity text not null,
  entity_id uuid,
  action text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_org_idx on activity(org_id, created_at desc);
