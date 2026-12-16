-- Garments One | Journal V1. Run once as the migration owner in Supabase.
begin;

-- The supplied scaffold has no profile migration. Reuse the PIP profile key if present.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text, email text, phone text,
  role text not null default 'user' check (role in ('user','admin')),
  blocked boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
-- Clients never assign their own role. The API uses the service role.
revoke insert, update, delete on public.profiles from anon, authenticated, public;
-- Row locks in the comment throttle require UPDATE on at least one column.
grant select, update (name) on public.profiles to service_role;

create function public.journal_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,name,email,phone)
    values(new.id, nullif(left(trim(new.raw_user_meta_data->>'full_name'),80),''), new.email, new.phone)
    on conflict (id) do nothing;
  return new;
end $$;
create trigger journal_create_profile after insert on auth.users
for each row execute function public.journal_new_profile();
insert into public.profiles(id,name,email,phone)
  select id, nullif(left(trim(raw_user_meta_data->>'full_name'),80),''), email, phone from auth.users
  on conflict (id) do nothing;

create table public.blog_categories (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.blog_tags (like public.blog_categories including all);
create unique index blog_categories_name on public.blog_categories(lower(name));
create unique index blog_tags_name on public.blog_tags(lower(name));

create table public.blog_media (
  id uuid primary key default gen_random_uuid(), url text unique not null, public_id text unique not null,
  width int not null, height int not null, deleting boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.blog_posts (
  id uuid primary key default gen_random_uuid(), title text not null, slug text not null unique,
  kind text not null check(kind in ('blog','news')), category_id uuid references public.blog_categories(id),
  author text not null, excerpt text not null, body jsonb not null, minutes int not null check(minutes>0),
  cover_url text references public.blog_media(url), cover_alt text not null default '',
  cover_caption text not null default '', cover_focus text not null check(cover_focus in ('top','center','bottom')),
  seo_title text not null default '', seo_description text not null default '',
  featured boolean not null default false, comments_enabled boolean not null default true,
  status text not null check (status in ('published','draft','scheduled')),
  publish_at timestamptz, version int not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check(status='draft' or (publish_at is not null and category_id is not null))
);
create table public.blog_post_tags (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.blog_posts(id) on delete cascade,
  tag_id uuid not null references public.blog_tags(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(post_id,tag_id)
);
create table public.blog_post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.blog_posts(id) on delete cascade,
  media_id uuid not null references public.blog_media(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(post_id,media_id)
);
create table public.blog_comments (
  id uuid primary key default gen_random_uuid(), post_id uuid not null references public.blog_posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null, name text not null,
  message text not null check (char_length(message) between 1 and 2000),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.market_rates (
  id uuid primary key default gen_random_uuid(), item text not null,
  value numeric(14,2) not null check(value>=0), unit text not null,
  rate_date date not null, note text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.blog_audit (
  id uuid primary key default gen_random_uuid(), actor uuid, action text not null, record_id uuid not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index blog_recent on public.blog_posts(featured desc,publish_at desc,id) where status <> 'draft';
create index blog_category on public.blog_posts(category_id, publish_at desc);
create index blog_edits on public.blog_posts(updated_at desc);
create index blog_tags_posts on public.blog_post_tags(tag_id,post_id);
create index blog_media_posts on public.blog_post_media(media_id,post_id);
create index blog_conversation on public.blog_comments(post_id,status,created_at desc);
create index blog_moderation on public.blog_comments(status,created_at desc);
create index blog_comment_author on public.blog_comments(user_id,created_at desc);
create unique index market_day on public.market_rates(lower(item),lower(unit),rate_date desc);

-- Deny direct Data API access. All RPCs below run with the invoker's permissions.
do $$
declare t text;
begin
  foreach t in array array['blog_categories','blog_tags','blog_media','blog_posts','blog_post_tags',
    'blog_post_media','blog_comments','market_rates','blog_audit'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to service_role',t);
  end loop;
end $$;

-- A due scheduled story becomes visible at database time, with no cron or privileged browser.
create view public.journal_cards with (security_invoker=true) as
select p.id,p.title,p.slug,p.excerpt,p.author,p.kind,p.cover_url,p.cover_alt,p.cover_caption,p.cover_focus,
  p.featured,p.publish_at,p.updated_at,p.version,p.minutes,p.comments_enabled,p.category_id,
  case when p.status='draft' then 'draft' when p.publish_at<=now() then 'published' else 'scheduled' end as status,
  case when c.id is not null then jsonb_build_object('id',c.id,'name',c.name,'slug',c.slug) end as category,
  coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'slug',t.slug) order by t.name)
    from public.blog_post_tags pt join public.blog_tags t on t.id=pt.tag_id where pt.post_id=p.id),'[]') as tags,
  (select count(*) from public.blog_comments m where m.post_id=p.id and m.status='approved') as comment_count
from public.blog_posts p left join public.blog_categories c on c.id=p.category_id;
revoke all on public.journal_cards from public,anon,authenticated;
grant select on public.journal_cards to service_role;

create function public.journal_profile(payload jsonb) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,'role',role,'blocked',blocked)
  from public.profiles where id=(payload->>'actor')::uuid
$$;

-- The actor key is injected by Express only after JWT verification.
create function public.journal_admin(payload jsonb) returns boolean language plpgsql stable set search_path='' as $$
begin
  if payload->>'actor' is null then return false; end if;
  if not exists(select 1 from public.profiles where id=(payload->>'actor')::uuid and role='admin' and not blocked)
  then raise insufficient_privilege; end if;
  return true;
end $$;

create function public.journal_list(payload jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare admin boolean:=public.journal_admin(payload);
  per_page int:=(payload->>'limit')::int; current_page int:=(payload->>'page')::int;
begin
  return (
    with filtered as materialized (
      select p.id,p.featured,p.publish_at,p.updated_at from public.blog_posts p
      left join public.blog_categories c on c.id=p.category_id
      where (admin or (p.status<>'draft' and p.publish_at<=now()))
        and (payload->>'status' is null or payload->>'status'=case when p.status='draft' then 'draft'
          when p.publish_at<=now() then 'published' else 'scheduled' end)
        and (payload->>'kind' is null or p.kind=payload->>'kind')
        and (payload->>'category' is null or c.slug=payload->>'category')
        and (payload->>'tag' is null or exists(select 1 from public.blog_post_tags pt
          join public.blog_tags t on t.id=pt.tag_id where pt.post_id=p.id and t.slug=payload->>'tag'))
        and (payload->>'q' is null or strpos(lower(p.title||' '||p.excerpt||' '||p.author),lower(payload->>'q'))>0)
    ), page as (
      select * from filtered order by (case when admin then updated_at end) desc,
        featured desc,publish_at desc,id limit per_page offset (current_page-1)*per_page
    )
    select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((
      select jsonb_agg(to_jsonb(c) order by (case when admin then f.updated_at end) desc,f.featured desc,f.publish_at desc,f.id)
      from page f join public.journal_cards c using (id)),'[]'))
  );
end $$;

create function public.journal_post(payload jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare admin boolean:=public.journal_admin(payload);
begin
  return (select to_jsonb(c) || jsonb_build_object('body',p.body,'seo_title',p.seo_title,
    'seo_description',p.seo_description,'related',case when admin then '[]'::jsonb else coalesce((
      select jsonb_agg(to_jsonb(other)) from (
        select * from public.journal_cards j where j.status='published' and j.id<>p.id
        order by (j.category_id=p.category_id) desc,j.publish_at desc,j.id limit 3
      ) other),'[]') end)
    from public.blog_posts p join public.journal_cards c using(id)
    where (admin and p.id=(payload->>'id')::uuid)
       or (not admin and c.status='published' and p.slug=payload->>'slug'));
end $$;

create function public.journal_topics(payload jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare admin boolean:=public.journal_admin(payload);
begin
  return jsonb_build_object('categories',coalesce((
    select jsonb_agg(to_jsonb(c) order by c.name) from public.blog_categories c where admin or exists(
      select 1 from public.blog_posts p where p.category_id=c.id and p.status<>'draft' and p.publish_at<=now())),'[]'),
    'tags',coalesce((select jsonb_agg(to_jsonb(t) order by t.name) from public.blog_tags t where admin or exists(
      select 1 from public.blog_post_tags pt join public.blog_posts p on p.id=pt.post_id
      where pt.tag_id=t.id and p.status<>'draft' and p.publish_at<=now())),'[]'));
end $$;

create function public.journal_comments(payload jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare admin boolean:=public.journal_admin(payload);
begin
  return (with filtered as materialized (
    select m.id,m.created_at from public.blog_comments m join public.blog_posts p on p.id=m.post_id
    where (admin or (p.status<>'draft' and p.publish_at<=now() and m.status='approved'))
    and (payload->>'slug' is null or p.slug=payload->>'slug')
    and (payload->>'status' is null or m.status=payload->>'status')
  ), page as (
    select * from filtered order by created_at desc,id limit (payload->>'limit')::int
    offset ((payload->>'page')::int-1)*(payload->>'limit')::int
  ) select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((
    select jsonb_agg(jsonb_build_object('id',m.id,'message',m.message,'name',m.name,'created_at',m.created_at,
      'slug',p.slug,'title',p.title,'post_id',p.id,'status',m.status) order by m.created_at desc,m.id)
    from page f join public.blog_comments m using(id) join public.blog_posts p on p.id=m.post_id),'[]')));
end $$;

create function public.journal_comment(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare actor uuid:=(payload->>'actor')::uuid; post uuid;
begin
  perform 1 from public.profiles where id=actor and not blocked for update;
  if not found then raise insufficient_privilege; end if;
  select id into post from public.blog_posts where slug=payload->>'slug' and status<>'draft'
    and publish_at<=now() and comments_enabled for share;
  if not found then raise no_data_found; end if;
  if (select count(*) from public.blog_comments where user_id=actor and created_at>now()-interval '1 minute')>=5
  then raise exception using errcode='P0429',message='Slow down'; end if;
  insert into public.blog_comments(post_id,user_id,name,message)
    values(post,actor,payload->>'name',payload->>'message');
  return '{"status":"pending"}';
end $$;

create function public.journal_rates(payload jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare admin boolean:=public.journal_admin(payload);
begin
  if not admin then
    return (select coalesce(jsonb_agg(to_jsonb(latest) order by latest.rate_date desc,latest.item),'[]')
      from (select distinct on (lower(item),lower(unit)) * from public.market_rates
        where rate_date<=(now() at time zone 'Asia/Kolkata')::date
        order by lower(item),lower(unit),rate_date desc) latest);
  end if;
  return jsonb_build_object('total',(select count(*) from public.market_rates),'items',coalesce((
    select jsonb_agg(to_jsonb(r)) from (select * from public.market_rates order by rate_date desc,item,id
      limit (payload->>'limit')::int offset ((payload->>'page')::int-1)*(payload->>'limit')::int) r),'[]'));
end $$;

create function public.journal_media(payload jsonb) returns jsonb language plpgsql stable set search_path='' as $$
begin
  if not public.journal_admin(payload) then raise insufficient_privilege; end if;
  return jsonb_build_object('total',(select count(*) from public.blog_media),'items',coalesce((
    select jsonb_agg(to_jsonb(r)) from (
      select m.id,m.url,m.width,m.height,m.deleting,
        (select count(*) from public.blog_post_media pm where pm.media_id=m.id) as uses
      from public.blog_media m order by m.created_at desc,m.id
      limit (payload->>'limit')::int offset ((payload->>'page')::int-1)*(payload->>'limit')::int
    ) r),'[]'));
end $$;

-- Post content, tag links and image references change atomically. The editor sends its original version.
create function public.journal_save_post(data jsonb) returns uuid language plpgsql set search_path='' as $$
declare target uuid:=(data->>'id')::uuid; old_version int; media uuid; src text;
  go_live timestamptz:=(data->>'publish_at')::timestamptz;
begin
  if target is not null then
    select version into strict old_version from public.blog_posts where id=target for update;
    if old_version is distinct from (data->>'version')::int then
      raise exception using errcode='P0409',message='Version mismatch';
    end if;
  else target:=gen_random_uuid(); end if;
  if data->>'status'='published' then go_live:=least(coalesce(go_live,now()),now());
  elsif data->>'status'='draft' then go_live:=null;
  elsif go_live is null or go_live<=now() then
    raise exception using errcode='P0400',message='Choose a future publish time.';
  end if;

  insert into public.blog_posts as p(id,title,slug,kind,category_id,author,excerpt,body,minutes,cover_url,cover_alt,
    cover_caption,cover_focus,seo_title,seo_description,featured,comments_enabled,status,publish_at)
  values(target,data->>'title',data->>'slug',data->>'kind',(data->>'category_id')::uuid,data->>'author',
    data->>'excerpt',data->'body',(data->>'minutes')::int,data->>'cover_url',data->>'cover_alt',
    data->>'cover_caption',data->>'cover_focus',data->>'seo_title',data->>'seo_description',
    (data->>'featured')::boolean,(data->>'comments_enabled')::boolean,data->>'status',go_live)
  on conflict (id) do update set title=excluded.title,slug=excluded.slug,kind=excluded.kind,
    category_id=excluded.category_id,author=excluded.author,excerpt=excluded.excerpt,body=excluded.body,
    minutes=excluded.minutes,cover_url=excluded.cover_url,cover_alt=excluded.cover_alt,
    cover_caption=excluded.cover_caption,cover_focus=excluded.cover_focus,seo_title=excluded.seo_title,
    seo_description=excluded.seo_description,featured=excluded.featured,comments_enabled=excluded.comments_enabled,
    status=excluded.status,publish_at=excluded.publish_at,version=p.version+1,updated_at=now();
  delete from public.blog_post_tags where post_id=target;
  insert into public.blog_post_tags(post_id,tag_id)
    select distinct target,value::uuid from jsonb_array_elements_text(data->'tag_ids');
  delete from public.blog_post_media where post_id=target;
  for src in select distinct value from jsonb_array_elements_text(data->'media_urls') order by value loop
    select id into media from public.blog_media where url=src and not deleting for share;
    if not found then raise exception using errcode='P0400',message='Choose an available image from Media.'; end if;
    insert into public.blog_post_media(post_id,media_id) values(target,media);
  end loop;
  return target;
end $$;

create function public.journal_write(payload jsonb) returns jsonb language plpgsql set search_path='' as $$
declare
  op text:=payload->>'operation'; data jsonb:=payload->'data'; target uuid:=(data->>'id')::uuid;
  result jsonb:='{}'; inserted boolean:=target is null;
begin
  if not public.journal_admin(payload) then raise insufficient_privilege; end if;
  case op
    when 'posts.save' then target:=public.journal_save_post(data);
    when 'posts.delete' then
      delete from public.blog_posts where id=target and version=(data->>'version')::int returning id into target;
      if not found then raise exception using errcode='P0409',message='Version mismatch'; end if;
    when 'categories.save' then
      if inserted then
        insert into public.blog_categories(name,slug) values(data->>'name',data->>'slug') returning id into target;
      else update public.blog_categories set name=data->>'name',slug=data->>'slug',updated_at=now()
        where id=target returning id into target; end if;
    when 'categories.delete' then delete from public.blog_categories where id=target returning id into target;
    when 'tags.save' then
      if inserted then
        insert into public.blog_tags(name,slug) values(data->>'name',data->>'slug') returning id into target;
      else update public.blog_tags set name=data->>'name',slug=data->>'slug',updated_at=now()
        where id=target returning id into target; end if;
    when 'tags.delete' then delete from public.blog_tags where id=target returning id into target;
    when 'rates.save' then
      if inserted then
        insert into public.market_rates(item,value,unit,rate_date,note)
          values(data->>'item',(data->>'value')::numeric,data->>'unit',(data->>'rate_date')::date,data->>'note')
          returning id into target;
      else update public.market_rates set item=data->>'item',value=(data->>'value')::numeric,unit=data->>'unit',
        rate_date=(data->>'rate_date')::date,note=data->>'note',updated_at=now() where id=target returning id into target;
      end if;
    when 'rates.delete' then delete from public.market_rates where id=target returning id into target;
    when 'comments.moderate' then update public.blog_comments set status=data->>'status',updated_at=now()
      where id=target returning id into target;
    when 'comments.delete' then delete from public.blog_comments where id=target returning id into target;
    when 'media.save' then
      insert into public.blog_media(url,public_id,width,height)
        values(data->>'url',data->>'public_id',(data->>'width')::int,(data->>'height')::int) returning id into target;
    when 'media.reserve' then
      -- Block new references before removing the file from Cloudinary. Failed deletions can be retried.
      update public.blog_media set deleting=true, updated_at=now() where id=target
        returning jsonb_build_object('public_id',public_id) into strict result;
      if exists(select 1 from public.blog_post_media where media_id=target) then raise foreign_key_violation; end if;
    when 'media.delete' then delete from public.blog_media where id=target and deleting returning id into target;
    else raise invalid_parameter_value;
  end case;
  if target is null then raise no_data_found; end if;
  insert into public.blog_audit(actor,action,record_id) values((payload->>'actor')::uuid,
    case when op like '%.save' then replace(op,'.save',case when inserted then '.create' else '.update' end)
      else op end,target);
  return result || jsonb_build_object('id',target);
end $$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('journal_profile','journal_new_profile','journal_admin',
    'journal_list','journal_post','journal_topics','journal_comments','journal_comment','journal_rates',
    'journal_media','journal_save_post','journal_write') loop
    execute format('revoke all on function %s from public,anon,authenticated',fn);
    execute format('grant execute on function %s to service_role',fn);
  end loop;
end $$;
notify pgrst,'reload schema';
commit;
