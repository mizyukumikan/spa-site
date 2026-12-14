create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  updated_at timestamptz not null default now()
);

create table public.drafts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  content text not null default '' check (char_length(content) <= 100000),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.drafts enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.drafts from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update on table public.drafts to authenticated;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can create their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can read their own draft"
  on public.drafts for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own draft"
  on public.drafts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own draft"
  on public.drafts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
