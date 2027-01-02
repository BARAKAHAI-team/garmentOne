-- Shadowfax shipping. Safe to run more than once (Supabase Dashboard -> SQL Editor).
alter table public.shipments
  add column if not exists payment_mode text,
  add column if not exists cod_amount integer not null default 0,
  add column if not exists sfx_status text,
  add column if not exists sfx_status_display text,
  add column if not exists label_url text,
  add column if not exists last_event_at timestamptz;

create index if not exists idx_shipments_tracking_number
  on public.shipments(tracking_number);

create table if not exists public.return_shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  awb_number text not null unique,
  reason text not null,
  sfx_status text,
  sfx_status_display text,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.shipment_events (
  id uuid primary key default gen_random_uuid(),
  awb_number text not null,
  event text not null,
  event_timestamp text not null default '',
  payload jsonb not null,
  received_at timestamptz not null default now(),
  unique (awb_number, event, event_timestamp)
);

-- Only the backend (service role) may access these tables.
alter table public.return_shipments enable row level security;
alter table public.shipment_events enable row level security;
grant all on public.return_shipments, public.shipment_events to service_role;