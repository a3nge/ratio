-- Ratio — Ménage : produits d'entretien (marque, nom, propriétés importantes, icône, couleur), reliés aux tâches.
-- À lancer après 029_menage.sql (SQL Editor → New query → Run). Peut être relancé sans risque.

create table if not exists public.house_products (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  brand text,
  name text not null,
  props jsonb not null default '[]',
  scent text,                             -- odeur : citron, lavande, sans parfum…      -- propriétés importantes : ["Porter des gants", "Ne pas mélanger avec la javel"]
  icon text,
  color text not null default '#8BC2EC',
  created_at timestamptz not null default now()
);
alter table public.house_tasks add column if not exists products uuid[] not null default '{}';

alter table public.house_products enable row level security;
drop policy if exists "foyer : tout" on public.house_products;
create policy "foyer : tout" on public.house_products for all to authenticated
  using (public.is_house_member(household_id)) with check (public.is_house_member(household_id));
grant select, insert, update, delete on public.house_products to authenticated;
do $$
begin
  begin execute 'alter publication supabase_realtime add table public.house_products';
  exception when duplicate_object then null; when undefined_object then null; end;
end $$;
