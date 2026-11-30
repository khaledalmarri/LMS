-- SkillX authenticated learning spaces. Run once in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  learning_goal text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  color text not null default '#B4513A' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  name text not null check (char_length(name) between 1 and 255),
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes between 0 and 52428800),
  created_at timestamptz not null default now()
);

create index if not exists courses_owner_idx on public.courses(owner_id, created_at desc);
create index if not exists workspaces_owner_idx on public.workspaces(owner_id, created_at desc);
create index if not exists workspaces_course_idx on public.workspaces(course_id);
create index if not exists folders_workspace_idx on public.folders(workspace_id, created_at);
create index if not exists documents_workspace_idx on public.documents(workspace_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.workspaces enable row level security;
alter table public.folders enable row level security;
alter table public.documents enable row level security;

drop policy if exists "profiles own rows" on public.profiles;
create policy "profiles own rows" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "courses own rows" on public.courses;
create policy "courses own rows" on public.courses for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "workspaces own rows" on public.workspaces;
create policy "workspaces own rows" on public.workspaces for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "folders own rows" on public.folders;
create policy "folders own rows" on public.folders for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "documents own rows" on public.documents;
create policy "documents own rows" on public.documents for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('learning-files', 'learning-files', false, 52428800, array['application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/markdown'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "users upload own learning files" on storage.objects;
create policy "users upload own learning files" on storage.objects for insert to authenticated
with check (bucket_id = 'learning-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "users read own learning files" on storage.objects;
create policy "users read own learning files" on storage.objects for select to authenticated
using (bucket_id = 'learning-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "users delete own learning files" on storage.objects;
create policy "users delete own learning files" on storage.objects for delete to authenticated
using (bucket_id = 'learning-files' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.skillx_new_user_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists skillx_new_user_profile on auth.users;
create trigger skillx_new_user_profile after insert on auth.users
for each row execute function public.skillx_new_user_profile();

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.courses, public.workspaces, public.folders, public.documents to authenticated;
