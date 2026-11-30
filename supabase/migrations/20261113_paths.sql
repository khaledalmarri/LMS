-- Run after 20261112_learning_workspace.sql.
create table if not exists public.path_steps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path_id uuid not null references public.courses(id) on delete cascade,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  completed_at timestamptz,
  unique (path_id, position)
);
create index if not exists path_steps_owner_path_idx on public.path_steps(owner_id, path_id, position);
alter table public.path_steps enable row level security;
drop policy if exists "path steps owned by user" on public.path_steps;
create policy "path steps owned by user" on public.path_steps for all to authenticated
using (owner_id = auth.uid() and exists (select 1 from public.courses c where c.id = path_id and c.owner_id = auth.uid()))
with check (owner_id = auth.uid() and exists (select 1 from public.courses c where c.id = path_id and c.owner_id = auth.uid()));
grant select, insert, update, delete on public.path_steps to authenticated;

alter table public.courses add column if not exists exam_name text;
alter table public.courses add column if not exists exam_url text;

-- Enforce the course sequence even when a client calls the API directly.
create or replace function public.skillx_path_step_order()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.completed_at is not null and old.completed_at is null
     and exists (select 1 from public.path_steps s
                 where s.path_id = new.path_id and s.position < new.position
                   and s.completed_at is null) then
    raise exception 'Complete earlier courses first';
  end if;
  if new.completed_at is null and old.completed_at is not null
     and exists (select 1 from public.path_steps s
                 where s.path_id = new.path_id and s.position > new.position
                   and s.completed_at is not null) then
    raise exception 'Undo later courses first';
  end if;
  return new;
end;
$$;
drop trigger if exists skillx_path_step_order on public.path_steps;
create trigger skillx_path_step_order before update of completed_at on public.path_steps
for each row execute function public.skillx_path_step_order();
