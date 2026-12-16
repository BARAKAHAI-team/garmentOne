-- Only the test database needs the roles and auth schema provided by hosted Supabase.
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, phone text, raw_user_meta_data jsonb);
