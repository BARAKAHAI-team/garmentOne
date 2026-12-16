-- =============================================================================
-- Garments One — Initial Supabase PostgreSQL Schema
-- Run this in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- Extensions
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Helper trigger function: auto-update updated_at
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. Profiles & Roles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  auth_provider text not null default 'phone' check (auth_provider in ('phone', 'google', 'email')),
  role text not null default 'user' check (role in ('user', 'seller', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper function for RLS without recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and (role = 'admin' or lower(email) = 'iammusharraf11@gmail.com')
  );
$$;

-- Prevent non-admin authenticated users from escalating their own role
-- (Allows SQL Editor / backend service_role where auth.uid() is NULL)
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only admins can change user roles';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_role_escalation on public.profiles;
create trigger trg_profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- Auto-create profile row when a user signs up via Google OAuth or Phone OTP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_provider text;
  v_role text;
begin
  v_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, ''), '@', 1),
    ''
  );
  v_provider := case
    when (new.raw_app_meta_data ->> 'provider') = 'google' then 'google'
    when (new.raw_app_meta_data ->> 'provider') = 'phone' then 'phone'
    else 'email'
  end;
  v_role := case
    when lower(coalesce(new.email, '')) = 'iammusharraf11@gmail.com' then 'admin'
    else 'user'
  end;

  insert into public.profiles (id, full_name, email, phone, auth_provider, role, avatar_url)
  values (
    new.id,
    v_name,
    coalesce(new.email, ''),
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone', ''),
    v_provider,
    v_role,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. Delivery Addresses
-- -----------------------------------------------------------------------------
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  pin_code text not null check (pin_code ~ '^\d{6}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_addresses_user on public.addresses(user_id);

drop trigger if exists trg_addresses_updated_at on public.addresses;
create trigger trg_addresses_updated_at
  before update on public.addresses
  for each row execute function public.set_updated_at();

create or replace function public.ensure_single_default_address()
returns trigger
language plpgsql
as $$
begin
  if new.is_default then
    update public.addresses
      set is_default = false
      where user_id = new.user_id and id <> new.id and is_default = true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_addresses_single_default on public.addresses;
create trigger trg_addresses_single_default
  after insert or update of is_default on public.addresses
  for each row execute function public.ensure_single_default_address();

-- -----------------------------------------------------------------------------
-- 3. Pattern Catalog & Private Pattern Files
-- -----------------------------------------------------------------------------
create table if not exists public.pattern_categories (
  slug text primary key,
  name text not null,
  description text not null,
  illustration text not null check (illustration in ('shirt', 'kurta', 'trousers', 'tshirt', 'kids', 'activewear')),
  sort_order integer not null default 0
);

create table if not exists public.patterns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category_slug text not null references public.pattern_categories(slug) on delete restrict,
  seller_id uuid references public.profiles(id) on delete set null,
  short_description text not null,
  description text not null,
  formats text[] not null check (
    cardinality(formats) > 0
    and formats <@ array['PDF', 'XLSX', 'AI', 'CDR']::text[]
  ),
  is_free boolean not null default false,
  price_inr integer not null default 0 check (price_inr >= 0),
  has_print_option boolean not null default false,
  print_price_inr integer check (print_price_inr is null or print_price_inr > 0),
  included_items text[] not null default '{}',
  sizes_covered text not null,
  seam_allowance_note text not null,
  license_terms text not null,
  illustration text not null check (illustration in ('shirt', 'kurta', 'trousers', 'tshirt', 'kids', 'activewear')),
  image_url text,
  gallery_urls text[] not null default '{}',
  featured boolean not null default false,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_pattern_pricing check (
    (is_free = true and price_inr = 0) or (is_free = false and price_inr > 0)
  ),
  constraint chk_pattern_print_price check (
    (has_print_option = false and print_price_inr is null)
    or (has_print_option = true and print_price_inr is not null and print_price_inr > 0)
  )
);

create index if not exists idx_patterns_category_status on public.patterns(category_slug, status);
create index if not exists idx_patterns_featured on public.patterns(featured) where status = 'approved';

drop trigger if exists trg_patterns_updated_at on public.patterns;
create trigger trg_patterns_updated_at
  before update on public.patterns
  for each row execute function public.set_updated_at();

-- Private storage metadata (never exposed directly to anonymous/public queries)
create table if not exists public.pattern_files (
  id uuid primary key default gen_random_uuid(),
  pattern_id uuid not null references public.patterns(id) on delete cascade,
  format text not null check (format in ('PDF', 'XLSX', 'AI', 'CDR')),
  file_name text not null,
  storage_bucket text not null default 'pattern-files',
  storage_path text not null,
  size_bytes integer not null check (size_bytes > 0),
  created_at timestamptz not null default now(),
  unique (pattern_id, format)
);

-- -----------------------------------------------------------------------------
-- 4. Clothing Store Products & Variants
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('mens', 'womens', 'essentials', 'workwear')),
  category_label text not null,
  seller_id uuid references public.profiles(id) on delete set null,
  short_description text not null,
  description text not null,
  fabric_details text not null,
  fit_details text not null,
  care_instructions text not null,
  price_inr integer not null check (price_inr > 0),
  illustration text not null check (illustration in ('shirt', 'kurta', 'trousers', 'tshirt', 'kids', 'activewear')),
  image_url text,
  gallery_urls text[] not null default '{}',
  size_chart jsonb not null,
  featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category_active on public.products(category, is_active);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text unique,
  size text not null,
  color text not null,
  color_token text not null,
  stock integer not null default 0 check (stock >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, size, color)
);

create index if not exists idx_variants_product on public.product_variants(product_id);

drop trigger if exists trg_variants_updated_at on public.product_variants;
create trigger trg_variants_updated_at
  before update on public.product_variants
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Shopping Bag & Wishlist
-- -----------------------------------------------------------------------------
create table if not exists public.bag_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null check (item_type in ('digital', 'physical', 'print_addon')),
  pattern_id uuid references public.patterns(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  quantity integer not null default 1 check (quantity > 0 and quantity <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_bag_item_target check (
    (item_type in ('digital', 'print_addon') and pattern_id is not null and product_id is null and variant_id is null)
    or
    (item_type = 'physical' and product_id is not null and variant_id is not null and pattern_id is null)
  ),
  constraint chk_bag_digital_qty check (
    item_type <> 'digital' or quantity = 1
  )
);

create unique index if not exists idx_bag_unique_pattern
  on public.bag_items(user_id, item_type, pattern_id)
  where pattern_id is not null;

create unique index if not exists idx_bag_unique_variant
  on public.bag_items(user_id, variant_id)
  where variant_id is not null;

drop trigger if exists trg_bag_items_updated_at on public.bag_items;
create trigger trg_bag_items_updated_at
  before update on public.bag_items
  for each row execute function public.set_updated_at();

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('pattern', 'product')),
  pattern_id uuid references public.patterns(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint chk_wishlist_target check (
    (kind = 'pattern' and pattern_id is not null and product_id is null)
    or
    (kind = 'product' and product_id is not null and pattern_id is null)
  )
);

create unique index if not exists idx_wishlist_unique_pattern
  on public.wishlist_items(user_id, pattern_id)
  where pattern_id is not null;

create unique index if not exists idx_wishlist_unique_product
  on public.wishlist_items(user_id, product_id)
  where product_id is not null;

-- -----------------------------------------------------------------------------
-- 6. Orders, Order Items & Shipments
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'Placed' check (status in ('Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  subtotal_inr integer not null check (subtotal_inr >= 0),
  shipping_inr integer not null default 0 check (shipping_inr >= 0),
  total_inr integer not null check (total_inr >= 0),
  payment_method text,
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  razorpay_signature text,
  contact_name text not null,
  contact_phone text not null,
  contact_email text not null,
  shipping_address jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_user_created on public.orders(user_id, created_at desc);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_type text not null check (item_type in ('digital', 'physical', 'print_addon')),
  pattern_id uuid references public.patterns(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  title text not null,
  slug text not null,
  variant_label text,
  formats text[],
  unit_price_inr integer not null check (unit_price_inr >= 0),
  quantity integer not null default 1 check (quantity > 0)
);

create index if not exists idx_order_items_order on public.order_items(order_id);

create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  carrier text not null default 'Shadowfax',
  tracking_number text not null,
  tracking_url text,
  estimated_delivery date,
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_shipments_updated_at on public.shipments;
create trigger trg_shipments_updated_at
  before update on public.shipments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Digital Entitlements & Download Audit Logs
-- -----------------------------------------------------------------------------
create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pattern_id uuid not null references public.patterns(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  source text not null check (source in ('free', 'purchased')),
  downloads_used integer not null default 0 check (downloads_used >= 0),
  max_downloads integer not null default 5 check (max_downloads > 0),
  acquired_at timestamptz not null default now(),
  unique (user_id, pattern_id)
);

create index if not exists idx_entitlements_user on public.entitlements(user_id);

create table if not exists public.download_logs (
  id uuid primary key default gen_random_uuid(),
  entitlement_id uuid not null references public.entitlements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  format text not null check (format in ('PDF', 'XLSX', 'AI', 'CDR')),
  created_at timestamptz not null default now()
);

create index if not exists idx_download_logs_entitlement on public.download_logs(entitlement_id);

-- -----------------------------------------------------------------------------
-- 8. Custom Job Orders & Reference Attachments
-- -----------------------------------------------------------------------------
create table if not exists public.job_orders (
  id uuid primary key default gen_random_uuid(),
  job_number text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  phone text not null,
  email text not null,
  service text not null check (service in ('Pattern making', 'Garment design', 'Fabric consumption', 'Pattern grading', 'Other')),
  description text not null,
  status text not null default 'Submitted' check (status in ('Submitted', 'Under review', 'Quoted', 'In production', 'Completed', 'Cancelled')),
  quoted_amount_inr integer check (quoted_amount_inr is null or quoted_amount_inr >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_job_orders_user_created on public.job_orders(user_id, created_at desc);

drop trigger if exists trg_job_orders_updated_at on public.job_orders;
create trigger trg_job_orders_updated_at
  before update on public.job_orders
  for each row execute function public.set_updated_at();

create table if not exists public.job_attachments (
  id uuid primary key default gen_random_uuid(),
  job_order_id uuid not null references public.job_orders(id) on delete cascade,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_attachments_job on public.job_attachments(job_order_id);

-- -----------------------------------------------------------------------------
-- 9. Industry Journal Posts
-- -----------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null,
  category text not null check (category in ('Market Watch', 'Pattern Room', 'Production', 'Sourcing')),
  author text not null,
  read_time_minutes integer not null default 4 check (read_time_minutes > 0),
  illustration text not null check (illustration in ('shirt', 'kurta', 'trousers', 'tshirt', 'kids', 'activewear')),
  image_url text,
  body jsonb not null,
  featured boolean not null default false,
  published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_posts_published on public.posts(published, published_at desc);

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. Community Q&A (Roadmap Phase 3 — moderated entities)
-- -----------------------------------------------------------------------------
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  slug text not null unique,
  title text not null,
  body text not null,
  category text not null default 'General',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_questions_status on public.questions(status, created_at desc);

drop trigger if exists trg_questions_updated_at on public.questions;
create trigger trg_questions_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

create table if not exists public.question_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_question_answers_updated_at on public.question_answers;
create trigger trg_question_answers_updated_at
  before update on public.question_answers
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. Row Level Security (RLS) & Role Grants
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Public catalog & published editorial tables readable by anonymous visitors
grant select on
  public.pattern_categories,
  public.patterns,
  public.products,
  public.product_variants,
  public.posts,
  public.questions,
  public.question_answers
to anon;

-- Authenticated users (protected row-by-row by RLS policies below)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.pattern_categories enable row level security;
alter table public.patterns enable row level security;
alter table public.pattern_files enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.bag_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.shipments enable row level security;
alter table public.entitlements enable row level security;
alter table public.download_logs enable row level security;
alter table public.job_orders enable row level security;
alter table public.job_attachments enable row level security;
alter table public.posts enable row level security;
alter table public.questions enable row level security;
alter table public.question_answers enable row level security;

-- Profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id and (role = 'user' or public.is_admin()));

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Addresses (own CRUD + admin read)
drop policy if exists "addresses_own_all" on public.addresses;
create policy "addresses_own_all" on public.addresses
  for all using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- Public catalogs (public read for approved/active, admin write)
drop policy if exists "pattern_categories_public_read" on public.pattern_categories;
create policy "pattern_categories_public_read" on public.pattern_categories
  for select using (true);

drop policy if exists "pattern_categories_admin_write" on public.pattern_categories;
create policy "pattern_categories_admin_write" on public.pattern_categories
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "patterns_public_read_approved" on public.patterns;
create policy "patterns_public_read_approved" on public.patterns
  for select using (status = 'approved' or auth.uid() = seller_id or public.is_admin());

drop policy if exists "patterns_admin_write" on public.patterns;
create policy "patterns_admin_write" on public.patterns
  for all using (public.is_admin()) with check (public.is_admin());

-- Private pattern file paths: admin CRUD + entitled customer read
drop policy if exists "pattern_files_admin_only" on public.pattern_files;
create policy "pattern_files_admin_only" on public.pattern_files
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "pattern_files_entitled_read" on public.pattern_files;
create policy "pattern_files_entitled_read" on public.pattern_files
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.entitlements e
      where e.pattern_id = pattern_files.pattern_id
        and e.user_id = auth.uid()
        and e.downloads_used < e.max_downloads
    )
  );

drop policy if exists "products_public_read_active" on public.products;
create policy "products_public_read_active" on public.products
  for select using (is_active = true or auth.uid() = seller_id or public.is_admin());

drop policy if exists "products_admin_write" on public.products;
create policy "products_admin_write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "variants_public_read" on public.product_variants;
create policy "variants_public_read" on public.product_variants
  for select using (
    exists (
      select 1 from public.products p
      where p.id = product_id and (p.is_active = true or public.is_admin())
    )
  );

drop policy if exists "variants_admin_write" on public.product_variants;
create policy "variants_admin_write" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

-- Bag & Wishlist (strictly own)
drop policy if exists "bag_own_all" on public.bag_items;
create policy "bag_own_all" on public.bag_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "wishlist_own_all" on public.wishlist_items;
create policy "wishlist_own_all" on public.wishlist_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Orders, Order Items, Shipments (read own; mutations via backend service_role or admin)
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own" on public.orders
  for insert with check (auth.uid() = user_id);

drop policy if exists "orders_admin_write" on public.orders;
create policy "orders_admin_write" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "order_items_select_own_or_admin" on public.order_items;
create policy "order_items_select_own_or_admin" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "order_items_insert_own" on public.order_items;
create policy "order_items_insert_own" on public.order_items
  for insert with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "order_items_admin_write" on public.order_items;
create policy "order_items_admin_write" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "shipments_select_own_or_admin" on public.shipments;
create policy "shipments_select_own_or_admin" on public.shipments
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "shipments_admin_write" on public.shipments;
create policy "shipments_admin_write" on public.shipments
  for all using (public.is_admin()) with check (public.is_admin());

-- Entitlements & Download Logs (own read/claim/log; admin full read)
drop policy if exists "entitlements_select_own_or_admin" on public.entitlements;
create policy "entitlements_select_own_or_admin" on public.entitlements
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "entitlements_insert_own" on public.entitlements;
create policy "entitlements_insert_own" on public.entitlements
  for insert with check (auth.uid() = user_id);

drop policy if exists "entitlements_update_own" on public.entitlements;
create policy "entitlements_update_own" on public.entitlements
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "download_logs_select_own_or_admin" on public.download_logs;
create policy "download_logs_select_own_or_admin" on public.download_logs
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "download_logs_insert_own" on public.download_logs;
create policy "download_logs_insert_own" on public.download_logs
  for insert with check (auth.uid() = user_id);

-- Job Orders & Attachments (own create/read + admin full access)
drop policy if exists "job_orders_select_own_or_admin" on public.job_orders;
create policy "job_orders_select_own_or_admin" on public.job_orders
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "job_orders_insert_own" on public.job_orders;
create policy "job_orders_insert_own" on public.job_orders
  for insert with check (auth.uid() = user_id);

drop policy if exists "job_orders_admin_update" on public.job_orders;
create policy "job_orders_admin_update" on public.job_orders
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "job_attachments_select_own_or_admin" on public.job_attachments;
create policy "job_attachments_select_own_or_admin" on public.job_attachments
  for select using (
    exists (
      select 1 from public.job_orders j
      where j.id = job_order_id and (j.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "job_attachments_insert_own" on public.job_attachments;
create policy "job_attachments_insert_own" on public.job_attachments
  for insert with check (
    exists (
      select 1 from public.job_orders j
      where j.id = job_order_id and j.user_id = auth.uid()
    )
  );

-- Posts (public read published, admin write)
drop policy if exists "posts_public_read" on public.posts;
create policy "posts_public_read" on public.posts
  for select using (published = true or public.is_admin());

drop policy if exists "posts_admin_write" on public.posts;
create policy "posts_admin_write" on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

-- Community Q&A (moderated)
drop policy if exists "questions_read_approved_or_own" on public.questions;
create policy "questions_read_approved_or_own" on public.questions
  for select using (status = 'approved' or auth.uid() = user_id or public.is_admin());

drop policy if exists "questions_insert_own" on public.questions;
create policy "questions_insert_own" on public.questions
  for insert with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "questions_admin_update" on public.questions;
create policy "questions_admin_update" on public.questions
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "answers_read_approved_or_own" on public.question_answers;
create policy "answers_read_approved_or_own" on public.question_answers
  for select using (status = 'approved' or auth.uid() = user_id or public.is_admin());

drop policy if exists "answers_insert_own" on public.question_answers;
create policy "answers_insert_own" on public.question_answers
  for insert with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 12. Supabase Storage Buckets
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('public-assets', 'public-assets', true),
  ('pattern-files', 'pattern-files', false),
  ('job-attachments', 'job-attachments', false)
on conflict (id) do nothing;

-- Public read for public-assets
drop policy if exists "public_assets_read" on storage.objects;
create policy "public_assets_read" on storage.objects
  for select using (bucket_id = 'public-assets');

drop policy if exists "public_assets_admin_write" on storage.objects;
create policy "public_assets_admin_write" on storage.objects
  for all using (bucket_id = 'public-assets' and public.is_admin())
  with check (bucket_id = 'public-assets' and public.is_admin());

-- Private job-attachments: user stores files under "<auth.uid()>/..."
drop policy if exists "job_attachments_storage_own" on storage.objects;
create policy "job_attachments_storage_own" on storage.objects
  for all using (
    bucket_id = 'job-attachments'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.is_admin())
  )
  with check (
    bucket_id = 'job-attachments'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.is_admin())
  );

-- Private pattern-files: admin CRUD + entitled customer signed download
drop policy if exists "pattern_files_admin_storage" on storage.objects;
create policy "pattern_files_admin_storage" on storage.objects
  for all using (bucket_id = 'pattern-files' and public.is_admin())
  with check (bucket_id = 'pattern-files' and public.is_admin());

drop policy if exists "pattern_files_entitled_storage_select" on storage.objects;
create policy "pattern_files_entitled_storage_select" on storage.objects
  for select using (
    bucket_id = 'pattern-files'
    and exists (
      select 1
      from public.pattern_files pf
      join public.entitlements e on e.pattern_id = pf.pattern_id
      where pf.storage_path = name
        and e.user_id = auth.uid()
        and e.downloads_used < e.max_downloads
    )
  );

-- -----------------------------------------------------------------------------
-- 13. Backfill Existing Users & Promote Admin Profile
-- -----------------------------------------------------------------------------
insert into public.profiles (id, full_name, email, phone, auth_provider, role, avatar_url)
select
  u.id,
  coalesce(
    u.raw_user_meta_data ->> 'full_name',
    u.raw_user_meta_data ->> 'name',
    split_part(coalesce(u.email, ''), '@', 1),
    ''
  ),
  coalesce(u.email, ''),
  coalesce(u.phone, u.raw_user_meta_data ->> 'phone', ''),
  case
    when (u.raw_app_meta_data ->> 'provider') = 'google' then 'google'
    when (u.raw_app_meta_data ->> 'provider') = 'phone' then 'phone'
    else 'email'
  end,
  case
    when lower(coalesce(u.email, '')) = 'iammusharraf11@gmail.com' then 'admin'
    else 'user'
  end,
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
on conflict (id) do nothing;

update public.profiles
set role = 'admin'
where lower(email) = 'iammusharraf11@gmail.com'
  and role <> 'admin';

-- -----------------------------------------------------------------------------
-- 14. Initial Seed Data: Pattern Categories
-- -----------------------------------------------------------------------------
insert into public.pattern_categories (slug, name, description, illustration, sort_order)
values
  ('mens', 'Men''s wear', 'Formal shirts, trousers, kurta blocks and utility outerwear.', 'shirt', 1),
  ('womens', 'Women''s wear', 'Kurtas, blouses, A-line dresses and pleated trouser blocks.', 'kurta', 2),
  ('kids', 'Kids and babywear', 'Graded children''s tops, rompers and school uniform blocks.', 'kids', 3),
  ('innerwear', 'Innerwear and activewear', 'Knit tees, track pants, vests and stretch activewear blocks.', 'activewear', 4)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- 15. Fabric Consumption Calculator (versions, estimates, sequences, strict RLS)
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
    select 1 from pg_constraint where conname = 'calc_garments_current_version_fk'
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

-- Reload PostgREST schema cache
notify pgrst, 'reload schema';
