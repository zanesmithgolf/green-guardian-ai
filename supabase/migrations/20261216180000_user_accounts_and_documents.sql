-- Green Guardian accounts and per-user course data.
-- Run this once in the Supabase SQL editor (Dashboard → SQL → New query).
-- It is safe to re-run: objects are created only if they are missing,
-- and policies are replaced.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  name text not null,
  role text not null,
  course text not null,
  email text not null,
  access_level text not null default 'admin',
  created_at timestamptz not null default now(),
  constraint profiles_access_level_check check (access_level in ('admin', 'staff')),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9._-]{2,40}$')
);

create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

create table if not exists public.user_documents (
  user_id uuid not null references auth.users (id) on delete cascade,
  doc_key text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, doc_key),
  constraint user_documents_key_check check (doc_key in (
    'tasks',
    'notices',
    'staff',
    'prescriptions',
    'chemicalApplications',
    'budgetEntries',
    'grassConfig',
    'annualBudget',
    'courseSettings',
    'events',
    'weeklyRounds',
    'courseLocation',
    'smartNotes',
    'greenSpeedLogs',
    'moistureLogs'
  ))
);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.user_documents enable row level security;
alter table public.user_documents force row level security;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists user_documents_set_updated_at on public.user_documents;
create trigger user_documents_set_updated_at
  before update on public.user_documents
  for each row execute function public.set_updated_at();

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- Login lookup. Callable before a session exists, so it cannot check auth.uid().
-- It returns only the email address. Row access uses auth.uid() on profiles, never JWT metadata.
create or replace function public.email_for_username(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.email
  from public.profiles as p
  where char_length(btrim(coalesce(p_username, ''))) between 2 and 40
    and lower(p.username) = lower(btrim(p_username))
  limit 1;
$$;

revoke all on function public.email_for_username(text) from public;
grant execute on function public.email_for_username(text) to anon, authenticated, service_role;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

drop policy if exists user_documents_select on public.user_documents;
create policy user_documents_select on public.user_documents
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists user_documents_insert on public.user_documents;
create policy user_documents_insert on public.user_documents
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists user_documents_update on public.user_documents;
create policy user_documents_update on public.user_documents
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists user_documents_delete on public.user_documents;
create policy user_documents_delete on public.user_documents
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.profiles from public, anon;
revoke all on table public.user_documents from public, anon;
grant select, insert, update, delete on table public.profiles to authenticated, service_role;
grant select, insert, update, delete on table public.user_documents to authenticated, service_role;
