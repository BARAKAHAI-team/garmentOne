-- =============================================================================
-- Product Variant Per-Color Images & Unique (product_id, size, color) Pair
-- Run this in Supabase Dashboard -> SQL Editor
-- =============================================================================

alter table public.product_variants
  add column if not exists image_url text,
  add column if not exists gallery_urls text[] not null default '{}'::text[];

-- Ensure each (product, size, color) pair is unique
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.product_variants'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%size%'
      and pg_get_constraintdef(oid) ilike '%color%'
  ) then
    alter table public.product_variants
      add constraint uq_product_variants_product_size_color
      unique (product_id, size, color);
  end if;
end $$;
