create table if not exists public.dog_feeding_rotation (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  rotation_order integer not null check (rotation_order > 0),
  created_at timestamptz not null default now(),
  unique (family_id, kid_id),
  unique (family_id, rotation_order)
);

create table if not exists public.dog_poop_rotation (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  rotation_order integer not null check (rotation_order > 0),
  created_at timestamptz not null default now(),
  unique (family_id, kid_id),
  unique (family_id, rotation_order)
);

create table if not exists public.dog_poop_state (
  family_id uuid primary key references public.families(id) on delete cascade,
  next_order integer not null default 1 check (next_order > 0),
  updated_at timestamptz not null default now()
);

alter table public.dog_feeding_rotation enable row level security;
alter table public.dog_poop_rotation enable row level security;
alter table public.dog_poop_state enable row level security;

drop policy if exists "parents can manage dog feeding rotation" on public.dog_feeding_rotation;
create policy "parents can manage dog feeding rotation"
on public.dog_feeding_rotation for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

drop policy if exists "parents can manage dog poop rotation" on public.dog_poop_rotation;
create policy "parents can manage dog poop rotation"
on public.dog_poop_rotation for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());

drop policy if exists "parents can manage dog poop state" on public.dog_poop_state;
create policy "parents can manage dog poop state"
on public.dog_poop_state for all
using (family_id = public.current_parent_family_id())
with check (family_id = public.current_parent_family_id());
