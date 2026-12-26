-- Ratio — Valises : tes bagages (dimensions, couleur, icône) et le volume des objets de la valise,
-- pour savoir quel bagage emporter. À lancer dans Supabase (SQL Editor → New query → Run). Peut être relancé sans risque.

create table if not exists public.luggage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  kind text not null default 'cabine',   -- cabine, moyenne, grande, sac-dos, petit-sac, sac-voyage, sac-main, autre
  length_cm numeric not null default 55,
  width_cm numeric not null default 40,
  height_cm numeric not null default 20,
  color text not null default '#7EC4EE',
  icon text,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.luggage enable row level security;
drop policy if exists "valises : les siennes" on public.luggage;
create policy "valises : les siennes" on public.luggage for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.luggage to authenticated;

-- Objets de la valise : type de la bibliothèque, quantité, volume unitaire (litres), bagage choisi
alter table public.packing add column if not exists type_id text;
alter table public.packing add column if not exists qty int not null default 1;
alter table public.packing add column if not exists volume numeric;
alter table public.packing add column if not exists luggage_id uuid references public.luggage(id) on delete set null;
