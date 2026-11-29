create table if not exists public.photos (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  region_code text not null,
  file_name text not null,
  created_at bigint not null,
  original_path text not null,
  display_path text not null,
  width integer not null,
  height integer not null
);

create table if not exists public.region_covers (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  region_code text not null,
  photo_id uuid not null references public.photos(id) on delete cascade,
  primary key (user_id, region_code)
);

alter table public.photos enable row level security;
alter table public.region_covers enable row level security;

create policy "Users can read their own photos" on public.photos for select using (auth.uid() = user_id);
create policy "Users can insert their own photos" on public.photos for insert with check (auth.uid() = user_id);
create policy "Users can delete their own photos" on public.photos for delete using (auth.uid() = user_id);
create policy "Users can read their own covers" on public.region_covers for select using (auth.uid() = user_id);
create policy "Users can insert their own covers" on public.region_covers for insert with check (auth.uid() = user_id);
create policy "Users can update their own covers" on public.region_covers for update using (auth.uid() = user_id);
create policy "Users can delete their own covers" on public.region_covers for delete using (auth.uid() = user_id);

insert into storage.buckets (id, name, public) values ('photomap', 'photomap', false) on conflict (id) do nothing;

create policy "Users can access their own PhotoMap files" on storage.objects for all
  using (bucket_id = 'photomap' and (storage.foldername(name))[1] = (auth.uid())::text)
  with check (bucket_id = 'photomap' and (storage.foldername(name))[1] = (auth.uid())::text);
