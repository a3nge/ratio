-- Ratio — phase 2 : menus et voyages.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

-- Repas (midi / dîner)
create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  slot text not null check (slot in ('midi','diner')),
  title text not null,
  tags text,
  ingredients text,          -- un ingrédient par ligne
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists meals_user_date_idx on public.meals (user_id, date);

-- Voyages
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  destination text,
  start_date date not null,
  end_date date not null,
  budget numeric(10,2),
  color text not null default '#FCCCDC',
  notes text,
  created_at timestamptz not null default now()
);

-- Programme : les événements de l'agenda rattachés à un voyage
alter table public.events add column if not exists trip_id uuid references public.trips on delete set null;
create index if not exists events_trip_idx on public.events (trip_id);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  trip_id uuid not null references public.trips on delete cascade,
  kind text not null default 'autre' check (kind in ('vol','train','bus','hebergement','location','activite','autre')),
  title text not null,
  date date,
  time text,
  details text,
  reference text,
  status text not null default 'a_reserver' check (status in ('confirme','a_reserver')),
  deadline date,
  amount numeric(10,2),
  paid boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  trip_id uuid not null references public.trips on delete cascade,
  label text not null,
  category text not null default 'divers' check (category in ('transport','logement','repas','activites','divers')),
  amount numeric(10,2) not null,
  paid boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.packing (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  trip_id uuid not null references public.trips on delete cascade,
  text text not null,
  section text,
  done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Accès depuis l'application
grant select, insert, update, delete on
  public.meals, public.trips, public.bookings, public.expenses, public.packing
to authenticated, service_role;

-- Sécurité : lignes personnelles + code Google Authenticator obligatoire
do $$
declare t text;
begin
  foreach t in array array['meals','trips','bookings','expenses','packing'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lignes perso" on public.%I', t);
    execute format('create policy "lignes perso" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists "double authentification" on public.%I', t);
    execute format(
      'create policy "double authentification" on public.%I as restrictive for all to authenticated '
      || 'using ((select auth.jwt() ->> ''aal'') = ''aal2'') with check ((select auth.jwt() ->> ''aal'') = ''aal2'')', t);
  end loop;
end $$;
