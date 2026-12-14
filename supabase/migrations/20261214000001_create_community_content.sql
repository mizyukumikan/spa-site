create table if not exists public.creative_ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 80),
  plot text not null check (char_length(plot) between 1 and 1000),
  tags text[] not null default '{}',
  display_name text not null default '匿名' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  check (cardinality(tags) <= 8)
);

alter table public.creative_ideas enable row level security;
grant select, insert on public.creative_ideas to anon, authenticated;

create policy "Anyone can read creative ideas"
  on public.creative_ideas for select
  to anon, authenticated
  using (true);

create policy "Anyone can submit creative ideas"
  on public.creative_ideas for insert
  to anon, authenticated
  with check (
    char_length(plot) between 1 and 1000
    and char_length(title) <= 80
    and cardinality(tags) <= 8
  );

create table if not exists public.monthly_prompts (
  id text primary key,
  month text not null,
  text text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists monthly_prompts_one_active
  on public.monthly_prompts (is_active)
  where is_active = true;

alter table public.monthly_prompts enable row level security;
grant select on public.monthly_prompts to anon, authenticated;

create policy "Anyone can read the active monthly prompt"
  on public.monthly_prompts for select
  to anon, authenticated
  using (is_active = true);

create table if not exists public.monthly_stories (
  id uuid primary key default gen_random_uuid(),
  prompt_id text not null references public.monthly_prompts(id),
  title text not null check (char_length(title) <= 80),
  story text not null check (char_length(story) between 1 and 50000),
  display_name text not null default '匿名' check (char_length(display_name) <= 80),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.monthly_stories enable row level security;
grant select, insert on public.monthly_stories to anon, authenticated;

create policy "Anyone can read explicitly public monthly stories"
  on public.monthly_stories for select
  to anon, authenticated
  using (is_public = true);

create policy "Anyone can submit explicitly public monthly stories"
  on public.monthly_stories for insert
  to anon, authenticated
  with check (
    is_public = true
    and char_length(story) between 1 and 50000
    and char_length(title) <= 80
  );

insert into public.monthly_prompts (id, month, text, is_active)
values (
  '2026-12',
  '2026年12月',
  '雨上がりの駅前で、誰もが一度だけ見たことのない未来を思い出す。',
  true
)
on conflict (id) do update
set month = excluded.month, text = excluded.text, is_active = excluded.is_active;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pose-images',
  'pose-images',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.pose_images (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 80),
  category text not null check (char_length(category) <= 30),
  image_url text not null,
  created_at timestamptz not null default now()
);

alter table public.pose_images enable row level security;
grant select, insert on public.pose_images to anon, authenticated;

create policy "Anyone can read pose images"
  on public.pose_images for select
  to anon, authenticated
  using (true);

create policy "Only site administrators can register pose images"
  on public.pose_images for insert
  to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Anyone can read pose reference files"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'pose-images');

create policy "Only site administrators can upload pose reference files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'pose-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
