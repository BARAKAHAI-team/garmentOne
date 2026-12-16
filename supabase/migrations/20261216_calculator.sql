-- =============================================================================
-- Garments One — Fabric Consumption Calculator Schema & RLS
-- Apply via Supabase Dashboard -> SQL Editor (or Postgres psql)
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Published & Draft Garment Definitions
-- -----------------------------------------------------------------------------
create table if not exists public.calc_garments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z][a-z0-9_-]{0,63}$'),
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.calc_garment_versions (
  id uuid primary key default gen_random_uuid(),
  garment_id uuid not null references public.calc_garments(id) on delete cascade,
  version_no integer not null check (version_no > 0),
  definition jsonb not null,
  definition_hash text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  notes text,
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (garment_id, version_no)
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'calc_garments_current_version_fk'
  ) then
    alter table public.calc_garments
      add constraint calc_garments_current_version_fk
      foreign key (current_version_id)
      references public.calc_garment_versions(id)
      on delete set null;
  end if;
end $$;

create index if not exists idx_calc_garments_status on public.calc_garments(status);
create index if not exists idx_calc_garment_versions_garment on public.calc_garment_versions(garment_id, version_no desc);

drop trigger if exists trg_calc_garments_updated_at on public.calc_garments;
create trigger trg_calc_garments_updated_at
  before update on public.calc_garments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Garment Validation Test Cases
-- -----------------------------------------------------------------------------
create table if not exists public.calc_test_cases (
  id uuid primary key default gen_random_uuid(),
  garment_id uuid not null references public.calc_garments(id) on delete cascade,
  name text not null,
  inputs jsonb not null default '{}'::jsonb,
  assignments jsonb not null default '{}'::jsonb,
  expected jsonb not null default '{}'::jsonb,
  tolerance double precision not null default 1e-6 check (tolerance > 0),
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  unique (garment_id, name)
);

create index if not exists idx_calc_test_cases_garment on public.calc_test_cases(garment_id);

-- -----------------------------------------------------------------------------
-- 3. Saved Costing Estimates & Estimate Lines (pinned to immutable versions)
-- -----------------------------------------------------------------------------
create table if not exists public.calc_estimates (
  id uuid primary key default gen_random_uuid(),
  reference_no text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  meta jsonb not null default '{}'::jsonb,
  totals jsonb not null default '{}'::jsonb,
  status text not null default 'saved' check (status in ('saved', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_calc_estimates_user_created on public.calc_estimates(user_id, created_at desc);

drop trigger if exists trg_calc_estimates_updated_at on public.calc_estimates;
create trigger trg_calc_estimates_updated_at
  before update on public.calc_estimates
  for each row execute function public.set_updated_at();

create table if not exists public.calc_estimate_lines (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references public.calc_estimates(id) on delete cascade,
  garment_version_id uuid not null references public.calc_garment_versions(id) on delete restrict,
  label text not null,
  quantity integer not null check (quantity >= 1 and quantity <= 10000000),
  inputs jsonb not null default '{}'::jsonb,
  assignments jsonb not null default '{}'::jsonb,
  rates jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_calc_estimate_lines_estimate on public.calc_estimate_lines(estimate_id, position asc);

-- -----------------------------------------------------------------------------
-- 4. Per-Year Reference Number Sequence Generator (GO-EST-YYYY-000123)
-- -----------------------------------------------------------------------------
create table if not exists public.calc_ref_counters (
  year integer primary key,
  last_value integer not null default 0 check (last_value >= 0)
);

create or replace function public.next_calc_reference_no(p_year integer default extract(year from now())::integer)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seq integer;
begin
  insert into public.calc_ref_counters (year, last_value)
  values (p_year, 1)
  on conflict (year)
  do update set last_value = public.calc_ref_counters.last_value + 1
  returning last_value into v_seq;

  return format('GO-EST-%s-%s', p_year, lpad(v_seq::text, 6, '0'));
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Row-Level Security & Strict Backend-Only Permissions
--    Tables live in exposed `public` schema: RLS enabled with NO public policies,
--    public/authenticated access revoked, and explicit privileges granted to service_role.
-- -----------------------------------------------------------------------------
alter table public.calc_garments enable row level security;
alter table public.calc_garment_versions enable row level security;
alter table public.calc_test_cases enable row level security;
alter table public.calc_estimates enable row level security;
alter table public.calc_estimate_lines enable row level security;
alter table public.calc_ref_counters enable row level security;

revoke all on table
  public.calc_garments,
  public.calc_garment_versions,
  public.calc_test_cases,
  public.calc_estimates,
  public.calc_estimate_lines,
  public.calc_ref_counters
from anon, authenticated;

revoke all on function public.next_calc_reference_no(integer) from anon, authenticated;

grant all on table
  public.calc_garments,
  public.calc_garment_versions,
  public.calc_test_cases,
  public.calc_estimates,
  public.calc_estimate_lines,
  public.calc_ref_counters
to service_role;

grant execute on function public.next_calc_reference_no(integer) to service_role;

notify pgrst, 'reload schema';
