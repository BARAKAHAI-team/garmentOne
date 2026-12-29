-- =============================================================================
-- Live Journal / Blog Comments, Replies & Likes
-- Run this in Supabase Dashboard -> SQL Editor
-- =============================================================================

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_id uuid references public.post_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(trim(body)) >= 2 and char_length(body) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_post_comments_post_created
  on public.post_comments(post_id, created_at desc);

create index if not exists idx_post_comments_parent
  on public.post_comments(parent_id);

create table if not exists public.post_comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index if not exists idx_post_comment_likes_comment
  on public.post_comment_likes(comment_id);

alter table public.post_comments enable row level security;
alter table public.post_comment_likes enable row level security;

-- Public read
drop policy if exists "post_comments_select_all" on public.post_comments;
create policy "post_comments_select_all"
  on public.post_comments for select using (true);

drop policy if exists "post_comment_likes_select_all" on public.post_comment_likes;
create policy "post_comment_likes_select_all"
  on public.post_comment_likes for select using (true);

-- Authenticated insert / delete (author or admin)
drop policy if exists "post_comments_insert_own" on public.post_comments;
create policy "post_comments_insert_own"
  on public.post_comments for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "post_comments_delete_own_or_admin" on public.post_comments;
create policy "post_comments_delete_own_or_admin"
  on public.post_comments for delete to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "post_comment_likes_insert_own" on public.post_comment_likes;
create policy "post_comment_likes_insert_own"
  on public.post_comment_likes for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "post_comment_likes_delete_own" on public.post_comment_likes;
create policy "post_comment_likes_delete_own"
  on public.post_comment_likes for delete to authenticated
  using (auth.uid() = user_id);

grant select on public.post_comments, public.post_comment_likes to anon;
grant select, insert, delete on public.post_comments, public.post_comment_likes to authenticated;
grant all on public.post_comments, public.post_comment_likes to service_role;
