create table if not exists public.parent_accounts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references public.families(id) on delete cascade,
  name text not null unique,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.parent_accounts enable row level security;

drop policy if exists "parents can read parent accounts" on public.parent_accounts;
create policy "parents can read parent accounts"
on public.parent_accounts for select
using (true);

alter table public.kids add column if not exists pin_hash text;

insert into public.parent_accounts (name, pin_hash, family_id)
values
  ('Jason', extensions.crypt('192398', extensions.gen_salt('bf')), (select id from public.families order by created_at limit 1)),
  ('Jodi', extensions.crypt('5472', extensions.gen_salt('bf')), (select id from public.families order by created_at limit 1))
on conflict (name) do update
set pin_hash = excluded.pin_hash,
    family_id = coalesce(public.parent_accounts.family_id, excluded.family_id);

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
