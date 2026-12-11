-- Ratio — routines (soins, médicaments, ménage…) : produits, routines par étapes, suivi du jour.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

-- Bibliothèque de produits (photo réduite dans l'application avant l'envoi)
create table if not exists public.routine_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  brand text,
  kind text,                 -- soin, medicament, menage, autre
  photo text,
  notes text,
  opened_on date,            -- ouvert le
  expires_on date,           -- à utiliser avant
  price numeric(10,2),       -- prix d'achat, pour le total et les rachats
  restock boolean not null default false,  -- à racheter
  created_at timestamptz not null default now()
);

-- Si la table existait déjà sans ces colonnes
alter table public.routine_products add column if not exists price numeric(10,2);
alter table public.routine_products add column if not exists restock boolean not null default false;

-- Routines : étapes ordonnées (produit, modalités d'application, temps de pose…)
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  kind text not null default 'soin',
  color text not null default '#FCCCDC',
  moment text not null default 'matin' check (moment in ('matin', 'midi', 'soir', 'nuit', 'libre')),
  days int[] not null default '{1,2,3,4,5,6,7}',   -- 1 = lundi … 7 = dimanche
  steps jsonb not null default '[]'::jsonb,
  notes text,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Ce qui a été fait, jour par jour
create table if not exists public.routine_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  routine_id uuid not null references public.routines on delete cascade,
  date date not null,
  done text[] not null default '{}',               -- identifiants des étapes cochées
  created_at timestamptz not null default now(),
  unique (routine_id, date)
);

do $$
declare t text;
begin
  foreach t in array array['routine_products', 'routines', 'routine_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lignes perso" on public.%I', t);
    execute format('create policy "lignes perso" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('drop policy if exists "double authentification" on public.%I', t);
    execute format(
      'create policy "double authentification" on public.%I as restrictive for all to authenticated '
      || 'using ((select auth.jwt() ->> ''aal'') = ''aal2'') with check ((select auth.jwt() ->> ''aal'') = ''aal2'')', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
