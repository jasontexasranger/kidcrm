create extension if not exists pgcrypto with schema extensions;

drop table if exists public.schedule_events cascade;
drop table if exists public.parent_accounts cascade;
drop table if exists public.dog_poop_state cascade;
drop table if exists public.dog_poop_rotation cascade;
drop table if exists public.dog_feeding_rotation cascade;
drop table if exists public.chore_completions cascade;
drop table if exists public.chores cascade;
drop table if exists public.kids cascade;
drop table if exists public.parent_profiles cascade;
drop table if exists public.families cascade;

drop function if exists public.kid_chores_between(uuid, date, date);
drop function if exists public.set_kid_pin(uuid, text);
drop function if exists public.create_family_for_parent(uuid, text, text, text);
drop function if exists public.verify_parent_pin(text, text);
drop function if exists public.award_kid_points(uuid, integer);
drop function if exists public.verify_kid_pin(text, uuid, text);
drop function if exists public.award_points_on_approval();
drop function if exists public.set_family_id_from_parent();
drop function if exists public.create_family_with_pin(text, text, text);
drop function if exists public.current_parent_family_id();

drop type if exists public.completion_status;
drop type if exists public.chore_recurrence;

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create table public.parent_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  family_id uuid references public.families(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.parent_accounts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references public.families(id) on delete cascade,
  name text not null unique,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create table public.kids (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  pin_hash text,
  points_balance integer not null default 0,
  created_at timestamptz not null default now(),
  unique (family_id, name)
);

create type public.chore_recurrence as enum ('none', 'daily', 'weekly');
create type public.completion_status as enum ('pending', 'approved', 'rejected');

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  title text not null,
  due_date date not null default current_date,
  recurrence public.chore_recurrence not null default 'none',
  points integer not null default 1 check (points >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.chore_completions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  chore_id uuid not null references public.chores(id) on delete cascade,
  occurrence_date date not null,
  note text,
  status public.completion_status not null default 'pending',
  completed_at timestamptz not null default now(),
  approved_at timestamptz,
  unique (chore_id, kid_id, occurrence_date)
);

create table public.schedule_events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null,
  event_date date not null,
  starts_at time,
  location text,
  created_at timestamptz not null default now()
);

create table public.dog_feeding_rotation (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  rotation_order integer not null check (rotation_order > 0),
  created_at timestamptz not null default now(),
  unique (family_id, kid_id),
  unique (family_id, rotation_order)
);

create table public.dog_poop_rotation (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  rotation_order integer not null check (rotation_order > 0),
  created_at timestamptz not null default now(),
  unique (family_id, kid_id),
  unique (family_id, rotation_order)
);

create table public.dog_poop_state (
  family_id uuid primary key references public.families(id) on delete cascade,
  next_order integer not null default 1 check (next_order > 0),
  updated_at timestamptz not null default now()
);

alter table public.families enable row level security;
alter table public.parent_profiles enable row level security;
alter table public.parent_accounts enable row level security;
alter table public.kids enable row level security;
alter table public.chores enable row level security;
alter table public.chore_completions enable row level security;
alter table public.schedule_events enable row level security;
alter table public.dog_feeding_rotation enable row level security;
alter table public.dog_poop_rotation enable row level security;
alter table public.dog_poop_state enable row level security;

create or replace function public.current_parent_family_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.parent_profiles where id = auth.uid()
$$;

create policy "parents can read their family"
on public.families for select
using (id = public.current_parent_family_id());

create policy "parents can read their profile"
on public.parent_profiles for select
using (id = auth.uid());

create policy "parents can read parent accounts"
on public.parent_accounts for select
using (true);

create policy "parents can manage kids"
on public.kids for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create policy "parents can manage chores"
on public.chores for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create policy "parents can manage completions"
on public.chore_completions for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create policy "parents can manage events"
on public.schedule_events for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create policy "parents can manage dog feeding rotation"
on public.dog_feeding_rotation for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create policy "parents can manage dog poop rotation"
on public.dog_poop_rotation for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create policy "parents can manage dog poop state"
on public.dog_poop_state for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

create or replace function public.create_family_with_pin(
  family_name text,
  family_slug text,
  family_pin text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_family_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.families (name, slug, pin_hash)
  values (family_name, lower(trim(family_slug)), extensions.crypt(family_pin, extensions.gen_salt('bf')))
  returning id into new_family_id;

  insert into public.parent_profiles (id, family_id)
  values (auth.uid(), new_family_id)
  on conflict (id) do update set family_id = excluded.family_id;

  return new_family_id;
end;
$$;

create or replace function public.verify_parent_pin(
  parent_name text,
  parent_pin text
)
returns table (parent_id uuid, parent_name text, family_id uuid)
language sql
security definer
set search_path = public
as $$
  select id, name, family_id
  from public.parent_accounts
  where lower(name) = lower(trim(parent_name))
    and pin_hash = extensions.crypt(parent_pin, pin_hash)
  limit 1
$$;

create or replace function public.create_family_for_parent(
  parent_account_id uuid,
  family_name text,
  family_slug text,
  family_pin text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_family_id uuid;
begin
  insert into public.families (name, slug, pin_hash)
  values (family_name, lower(trim(family_slug)), extensions.crypt(family_pin, extensions.gen_salt('bf')))
  returning id into new_family_id;

  update public.parent_accounts
  set family_id = new_family_id
  where id = parent_account_id or family_id is null;

  return new_family_id;
end;
$$;

create or replace function public.set_family_id_from_parent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.family_id is null then
    new.family_id := public.current_parent_family_id();
  end if;
  return new;
end;
$$;

create trigger kids_family_id_default
before insert on public.kids
for each row execute function public.set_family_id_from_parent();

create trigger chores_family_id_default
before insert on public.chores
for each row execute function public.set_family_id_from_parent();

create trigger events_family_id_default
before insert on public.schedule_events
for each row execute function public.set_family_id_from_parent();

create or replace function public.award_points_on_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chore_points integer;
begin
  if old.status is distinct from 'approved' and new.status = 'approved' then
    select points into chore_points from public.chores where id = new.chore_id;
    update public.kids
      set points_balance = points_balance + coalesce(chore_points, 0)
      where id = new.kid_id;
  end if;
  return new;
end;
$$;

create trigger completion_approval_points
after update on public.chore_completions
for each row execute function public.award_points_on_approval();

create or replace function public.verify_kid_pin(
  family_slug text,
  selected_kid_id uuid,
  family_pin text
)
returns table (family_id uuid, kid_id uuid, kid_name text)
language sql
security definer
set search_path = public
as $$
  select f.id, k.id, k.name
  from public.families f
  join public.kids k on k.family_id = f.id
  where f.slug = lower(trim(family_slug))
    and k.id = selected_kid_id
    and (
      (k.pin_hash is null and f.pin_hash = extensions.crypt(family_pin, f.pin_hash))
      or (k.pin_hash is not null and k.pin_hash = extensions.crypt(family_pin, k.pin_hash))
    )
  limit 1
$$;

create or replace function public.award_kid_points(
  selected_kid_id uuid,
  point_amount integer
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.kids
  set points_balance = points_balance + greatest(point_amount, 0)
  where id = selected_kid_id
$$;

create or replace function public.kid_chores_between(
  selected_kid_id uuid,
  start_date date,
  end_date date
)
returns table (
  chore_id uuid,
  title text,
  points integer,
  occurrence_date date,
  status public.completion_status
)
language sql
security definer
set search_path = public
as $$
  with days as (
    select generate_series(start_date, end_date, interval '1 day')::date as day
  )
  select c.id, c.title, c.points, d.day, cc.status
  from public.chores c
  join days d on (
    (c.recurrence = 'none' and c.due_date = d.day)
    or (c.recurrence = 'daily' and c.due_date <= d.day)
    or (c.recurrence = 'weekly' and c.due_date <= d.day and extract(dow from c.due_date) = extract(dow from d.day))
  )
  left join public.chore_completions cc
    on cc.chore_id = c.id
    and cc.kid_id = c.kid_id
    and cc.occurrence_date = d.day
  where c.kid_id = selected_kid_id
    and c.is_active
  order by d.day, c.created_at
$$;

create or replace function public.set_kid_pin(
  selected_kid_id uuid,
  kid_pin text
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.kids
  set pin_hash = extensions.crypt(kid_pin, extensions.gen_salt('bf'))
  where id = selected_kid_id
$$;

insert into public.parent_accounts (name, pin_hash)
values
  ('Jason', extensions.crypt('192398', extensions.gen_salt('bf'))),
  ('Jodi', extensions.crypt('5472', extensions.gen_salt('bf')))
on conflict (name) do update
set pin_hash = excluded.pin_hash;
