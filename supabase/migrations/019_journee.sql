-- Ratio — Journée : planifier les tâches d'une journée sur une frise horaire.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

-- Personnes à qui attribuer des tâches (toi, ton/ta partenaire, les enfants…)
create table if not exists public.day_people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null default '#FCCCDC',
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Actions par défaut (réveil, repas, sport…) : durée, couleur, texture et icône réglables
create table if not exists public.day_presets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  duration int not null default 30,          -- minutes
  color text not null default '#FCCCDC',
  texture text not null default 'uni',       -- uni, grain, degrade, aurore
  icon text,                                 -- nom Iconify, ex. ph:coffee-fill
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Tâches de la journée
create table if not exists public.day_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  start text,                                -- « HH:MM » (heure locale) ; vide = à placer
  duration int not null default 30,          -- minutes
  title text not null,
  color text not null default '#FCCCDC',
  texture text not null default 'uni',
  icon text,
  notes text,
  price numeric(10,2),
  place text,
  subtasks jsonb not null default '[]'::jsonb, -- [{ id, title, time, done, person }]
  people uuid[] not null default '{}',       -- personnes concernées
  list_id uuid references public.lists on delete set null,
  event_id uuid references public.events on delete set null,
  done boolean not null default false,
  done_at timestamptz,
  position int not null default 0,          -- ordre dans le méli-mélo (tâches sans horaire)
  created_at timestamptz not null default now()
);
-- Si la table existait déjà (première version de la Journée)
alter table public.day_tasks add column if not exists position int not null default 0;

create index if not exists day_tasks_user_date on public.day_tasks (user_id, date);

do $$
declare t text;
begin
  foreach t in array array['day_people', 'day_presets', 'day_tasks'] loop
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
