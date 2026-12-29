-- =============================================================================
-- Admin Notifications Table (in-app notifications for custom job orders, etc.)
-- Run this in Supabase Dashboard -> SQL Editor
-- =============================================================================

create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'job_order' check (type in ('job_order', 'order', 'system')),
  title text not null,
  message text not null,
  job_order_id uuid references public.job_orders(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  customer_name text,
  customer_phone text,
  customer_email text,
  service text,
  attachments jsonb not null default '[]'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_notifications_unread_created
  on public.admin_notifications(is_read, created_at desc);

alter table public.admin_notifications enable row level security;

drop policy if exists "Admins can view notifications" on public.admin_notifications;
create policy "Admins can view notifications"
  on public.admin_notifications
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update notifications" on public.admin_notifications;
create policy "Admins can update notifications"
  on public.admin_notifications
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, update on public.admin_notifications to authenticated;
grant all on public.admin_notifications to service_role;
