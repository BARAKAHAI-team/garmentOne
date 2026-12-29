-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text NOT NULL DEFAULT ''::text,
  email text NOT NULL DEFAULT ''::text,
  phone text NOT NULL DEFAULT ''::text,
  auth_provider text NOT NULL DEFAULT 'phone'::text CHECK (auth_provider = ANY (ARRAY['phone'::text, 'google'::text, 'email'::text])),
  role text NOT NULL DEFAULT 'user'::text CHECK (role = ANY (ARRAY['user'::text, 'seller'::text, 'admin'::text])),
  avatar_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.addresses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  state text NOT NULL,
  pin_code text NOT NULL CHECK (pin_code ~ '^\d{6}$'::text),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT addresses_pkey PRIMARY KEY (id),
  CONSTRAINT addresses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.pattern_categories (
  slug text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  illustration text NOT NULL CHECK (illustration = ANY (ARRAY['shirt'::text, 'kurta'::text, 'trousers'::text, 'tshirt'::text, 'kids'::text, 'activewear'::text])),
  sort_order integer NOT NULL DEFAULT 0,
  CONSTRAINT pattern_categories_pkey PRIMARY KEY (slug)
);
CREATE TABLE public.patterns (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  category_slug text NOT NULL,
  seller_id uuid,
  short_description text NOT NULL,
  description text NOT NULL,
  formats ARRAY NOT NULL CHECK (cardinality(formats) > 0 AND formats <@ ARRAY['PDF'::text, 'XLSX'::text, 'AI'::text, 'CDR'::text]),
  is_free boolean NOT NULL DEFAULT false,
  price_inr integer NOT NULL DEFAULT 0 CHECK (price_inr >= 0),
  has_print_option boolean NOT NULL DEFAULT false,
  print_price_inr integer CHECK (print_price_inr IS NULL OR print_price_inr > 0),
  included_items ARRAY NOT NULL DEFAULT '{}'::text[],
  sizes_covered text NOT NULL,
  seam_allowance_note text NOT NULL,
  license_terms text NOT NULL,
  illustration text NOT NULL CHECK (illustration = ANY (ARRAY['shirt'::text, 'kurta'::text, 'trousers'::text, 'tshirt'::text, 'kids'::text, 'activewear'::text])),
  image_url text,
  gallery_urls ARRAY NOT NULL DEFAULT '{}'::text[],
  featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'approved'::text CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT patterns_pkey PRIMARY KEY (id),
  CONSTRAINT patterns_category_slug_fkey FOREIGN KEY (category_slug) REFERENCES public.pattern_categories(slug),
  CONSTRAINT patterns_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.pattern_files (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  pattern_id uuid NOT NULL,
  format text NOT NULL CHECK (format = ANY (ARRAY['PDF'::text, 'XLSX'::text, 'AI'::text, 'CDR'::text])),
  file_name text NOT NULL,
  storage_bucket text NOT NULL DEFAULT 'pattern-files'::text,
  storage_path text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT pattern_files_pkey PRIMARY KEY (id),
  CONSTRAINT pattern_files_pattern_id_fkey FOREIGN KEY (pattern_id) REFERENCES public.patterns(id)
);
CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL CHECK (category = ANY (ARRAY['mens'::text, 'womens'::text, 'essentials'::text, 'workwear'::text])),
  category_label text NOT NULL,
  seller_id uuid,
  short_description text NOT NULL,
  description text NOT NULL,
  fabric_details text NOT NULL,
  fit_details text NOT NULL,
  care_instructions text NOT NULL,
  price_inr integer NOT NULL CHECK (price_inr > 0),
  illustration text NOT NULL CHECK (illustration = ANY (ARRAY['shirt'::text, 'kurta'::text, 'trousers'::text, 'tshirt'::text, 'kids'::text, 'activewear'::text])),
  image_url text,
  gallery_urls ARRAY NOT NULL DEFAULT '{}'::text[],
  size_chart jsonb NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.product_variants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  sku text UNIQUE,
  size text NOT NULL,
  color text NOT NULL,
  color_token text NOT NULL,
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT product_variants_pkey PRIMARY KEY (id),
  CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.bag_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  item_type text NOT NULL CHECK (item_type = ANY (ARRAY['digital'::text, 'physical'::text, 'print_addon'::text])),
  pattern_id uuid,
  product_id uuid,
  variant_id uuid,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 20),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT bag_items_pkey PRIMARY KEY (id),
  CONSTRAINT bag_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT bag_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id),
  CONSTRAINT bag_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT bag_items_pattern_id_fkey FOREIGN KEY (pattern_id) REFERENCES public.patterns(id)
);
CREATE TABLE public.wishlist_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind = ANY (ARRAY['pattern'::text, 'product'::text])),
  pattern_id uuid,
  product_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT wishlist_items_pkey PRIMARY KEY (id),
  CONSTRAINT wishlist_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT wishlist_items_pattern_id_fkey FOREIGN KEY (pattern_id) REFERENCES public.patterns(id),
  CONSTRAINT wishlist_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'Placed'::text CHECK (status = ANY (ARRAY['Placed'::text, 'Packed'::text, 'Shipped'::text, 'Delivered'::text, 'Cancelled'::text])),
  payment_status text NOT NULL DEFAULT 'pending'::text CHECK (payment_status = ANY (ARRAY['pending'::text, 'paid'::text, 'failed'::text, 'refunded'::text])),
  subtotal_inr integer NOT NULL CHECK (subtotal_inr >= 0),
  shipping_inr integer NOT NULL DEFAULT 0 CHECK (shipping_inr >= 0),
  total_inr integer NOT NULL CHECK (total_inr >= 0),
  payment_method text,
  razorpay_order_id text UNIQUE,
  razorpay_payment_id text UNIQUE,
  razorpay_signature text,
  contact_name text NOT NULL,
  contact_phone text NOT NULL,
  contact_email text NOT NULL,
  shipping_address jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  item_type text NOT NULL CHECK (item_type = ANY (ARRAY['digital'::text, 'physical'::text, 'print_addon'::text])),
  pattern_id uuid,
  product_id uuid,
  variant_id uuid,
  title text NOT NULL,
  slug text NOT NULL,
  variant_label text,
  formats ARRAY,
  unit_price_inr integer NOT NULL CHECK (unit_price_inr >= 0),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT order_items_pattern_id_fkey FOREIGN KEY (pattern_id) REFERENCES public.patterns(id),
  CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id)
);
CREATE TABLE public.shipments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE,
  carrier text NOT NULL DEFAULT 'Shadowfax'::text,
  tracking_number text NOT NULL,
  tracking_url text,
  estimated_delivery date,
  shipped_at timestamp with time zone,
  delivered_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT shipments_pkey PRIMARY KEY (id),
  CONSTRAINT shipments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);
CREATE TABLE public.entitlements (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pattern_id uuid NOT NULL,
  order_id uuid,
  source text NOT NULL CHECK (source = ANY (ARRAY['free'::text, 'purchased'::text])),
  downloads_used integer NOT NULL DEFAULT 0 CHECK (downloads_used >= 0),
  max_downloads integer NOT NULL DEFAULT 5 CHECK (max_downloads > 0),
  acquired_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT entitlements_pkey PRIMARY KEY (id),
  CONSTRAINT entitlements_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT entitlements_pattern_id_fkey FOREIGN KEY (pattern_id) REFERENCES public.patterns(id),
  CONSTRAINT entitlements_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);
CREATE TABLE public.download_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  entitlement_id uuid NOT NULL,
  user_id uuid NOT NULL,
  format text NOT NULL CHECK (format = ANY (ARRAY['PDF'::text, 'XLSX'::text, 'AI'::text, 'CDR'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT download_logs_pkey PRIMARY KEY (id),
  CONSTRAINT download_logs_entitlement_id_fkey FOREIGN KEY (entitlement_id) REFERENCES public.entitlements(id),
  CONSTRAINT download_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.job_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  job_number text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  service text NOT NULL CHECK (service = ANY (ARRAY['Pattern making'::text, 'Garment design'::text, 'Fabric consumption'::text, 'Pattern grading'::text, 'Other'::text])),
  description text NOT NULL,
  status text NOT NULL DEFAULT 'Submitted'::text CHECK (status = ANY (ARRAY['Submitted'::text, 'Under review'::text, 'Quoted'::text, 'In production'::text, 'Completed'::text, 'Cancelled'::text])),
  quoted_amount_inr integer CHECK (quoted_amount_inr IS NULL OR quoted_amount_inr >= 0),
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT job_orders_pkey PRIMARY KEY (id),
  CONSTRAINT job_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.job_attachments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  job_order_id uuid NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  storage_path text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT job_attachments_pkey PRIMARY KEY (id),
  CONSTRAINT job_attachments_job_order_id_fkey FOREIGN KEY (job_order_id) REFERENCES public.job_orders(id)
);
CREATE TABLE public.posts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  excerpt text NOT NULL,
  category text NOT NULL CHECK (category = ANY (ARRAY['Market Watch'::text, 'Pattern Room'::text, 'Production'::text, 'Sourcing'::text])),
  author text NOT NULL,
  read_time_minutes integer NOT NULL DEFAULT 4 CHECK (read_time_minutes > 0),
  illustration text NOT NULL CHECK (illustration = ANY (ARRAY['shirt'::text, 'kurta'::text, 'trousers'::text, 'tshirt'::text, 'kids'::text, 'activewear'::text])),
  image_url text,
  body jsonb NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  published boolean NOT NULL DEFAULT true,
  published_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT posts_pkey PRIMARY KEY (id)
);
CREATE TABLE public.questions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'General'::text,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT questions_pkey PRIMARY KEY (id),
  CONSTRAINT questions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.question_answers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL,
  user_id uuid NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'approved'::text CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT question_answers_pkey PRIMARY KEY (id),
  CONSTRAINT question_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id),
  CONSTRAINT question_answers_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  razorpay_payment_id text NOT NULL UNIQUE,
  razorpay_order_id text NOT NULL,
  amount_paise integer NOT NULL,
  method text,
  status text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);
CREATE TABLE public.webhook_events (
  event_id text NOT NULL,
  event_type text NOT NULL,
  received_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT webhook_events_pkey PRIMARY KEY (event_id)
);
CREATE TABLE public.calc_garments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z][a-z0-9_-]{0,63}$'::text),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])),
  current_version_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT calc_garments_pkey PRIMARY KEY (id),
  CONSTRAINT calc_garments_current_version_fk FOREIGN KEY (current_version_id) REFERENCES public.calc_garment_versions(id)
);
CREATE TABLE public.calc_garment_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  garment_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  definition jsonb NOT NULL,
  definition_hash text NOT NULL,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])),
  notes text,
  published_by uuid,
  published_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT calc_garment_versions_pkey PRIMARY KEY (id),
  CONSTRAINT calc_garment_versions_garment_id_fkey FOREIGN KEY (garment_id) REFERENCES public.calc_garments(id),
  CONSTRAINT calc_garment_versions_published_by_fkey FOREIGN KEY (published_by) REFERENCES auth.users(id)
);
CREATE TABLE public.calc_test_cases (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  garment_id uuid NOT NULL,
  name text NOT NULL,
  inputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  assignments jsonb NOT NULL DEFAULT '{}'::jsonb,
  expected jsonb NOT NULL DEFAULT '{}'::jsonb,
  tolerance double precision NOT NULL DEFAULT 0.000001 CHECK (tolerance > 0::double precision),
  source text NOT NULL DEFAULT 'manual'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT calc_test_cases_pkey PRIMARY KEY (id),
  CONSTRAINT calc_test_cases_garment_id_fkey FOREIGN KEY (garment_id) REFERENCES public.calc_garments(id)
);
CREATE TABLE public.calc_estimates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  reference_no text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  totals jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'saved'::text CHECK (status = ANY (ARRAY['saved'::text, 'archived'::text])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT calc_estimates_pkey PRIMARY KEY (id),
  CONSTRAINT calc_estimates_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.calc_estimate_lines (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  estimate_id uuid NOT NULL,
  garment_version_id uuid NOT NULL,
  label text NOT NULL,
  quantity integer NOT NULL CHECK (quantity >= 1 AND quantity <= 10000000),
  inputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  assignments jsonb NOT NULL DEFAULT '{}'::jsonb,
  rates jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  position integer NOT NULL DEFAULT 0 CHECK ("position" >= 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT calc_estimate_lines_pkey PRIMARY KEY (id),
  CONSTRAINT calc_estimate_lines_estimate_id_fkey FOREIGN KEY (estimate_id) REFERENCES public.calc_estimates(id),
  CONSTRAINT calc_estimate_lines_garment_version_id_fkey FOREIGN KEY (garment_version_id) REFERENCES public.calc_garment_versions(id)
);
CREATE TABLE public.calc_ref_counters (
  year integer NOT NULL,
  last_value integer NOT NULL DEFAULT 0 CHECK (last_value >= 0),
  CONSTRAINT calc_ref_counters_pkey PRIMARY KEY (year)
);
CREATE TABLE public.admin_notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  type text NOT NULL DEFAULT 'job_order'::text CHECK (type = ANY (ARRAY['job_order'::text, 'order'::text, 'system'::text])),
  title text NOT NULL,
  message text NOT NULL,
  job_order_id uuid,
  order_id uuid,
  customer_name text,
  customer_phone text,
  customer_email text,
  service text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT admin_notifications_pkey PRIMARY KEY (id),
  CONSTRAINT admin_notifications_job_order_id_fkey FOREIGN KEY (job_order_id) REFERENCES public.job_orders(id),
  CONSTRAINT admin_notifications_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);