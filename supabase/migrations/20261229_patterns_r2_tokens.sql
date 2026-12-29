-- =============================================================================
-- Pattern Flow Update:
-- 1. Allow ANY pattern file type (ZIP, CDR, PDF, AI, DXF, XLSX, etc.)
-- 2. Allow empty `formats` array on `patterns` (no forced format checkboxes)
-- 3. Add `public.download_tokens` for single-use, 60-second anti-share links
-- Run this in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Relax `patterns.formats` constraint (allow empty array & any format string)
alter table public.patterns
  alter column formats set default '{}'::text[];

do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.patterns'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%formats%'
  loop
    execute format('alter table public.patterns drop constraint %I', c_name);
  end loop;
end $$;

-- 2. Relax `pattern_files.format` constraint (allow ZIP, RAR, DXF, CDR, PDF, etc.)
do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.pattern_files'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%format%'
  loop
    execute format('alter table public.pattern_files drop constraint %I', c_name);
  end loop;
end $$;

-- Drop old unique (pattern_id, format) constraint if present so multiple files of same type (e.g. 2 ZIPs) are allowed
do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.pattern_files'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%format%'
  loop
    execute format('alter table public.pattern_files drop constraint %I', c_name);
  end loop;
end $$;

alter table public.pattern_files
  alter column storage_bucket set default 'r2';

-- 3. Relax `download_logs.format` constraint so any downloaded file type logs cleanly
do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.download_logs'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%format%'
  loop
    execute format('alter table public.download_logs drop constraint %I', c_name);
  end loop;
end $$;

-- 4. One-time, short-lived download tokens (prevents link sharing!)
--    Backend creates a 60-second token after verifying JWT + entitlement + quota.
--    On first GET /api/downloads/stream/:token, `used_at` is set atomically.
--    Any shared/reused link returns 410 Gone immediately.
create table if not exists public.download_tokens (
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  entitlement_id uuid references public.entitlements(id) on delete cascade,
  pattern_file_id uuid references public.pattern_files(id) on delete cascade,
  storage_bucket text not null default 'r2',
  storage_path text not null,
  file_name text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_download_tokens_expires
  on public.download_tokens(expires_at);

alter table public.download_tokens enable row level security;

-- Lock down directly from anon/authenticated; only backend service_role accesses tokens.
revoke all on public.download_tokens from anon, authenticated;
grant all on public.download_tokens to service_role;
