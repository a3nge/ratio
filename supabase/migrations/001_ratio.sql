-- Ratio — schéma de la base (phase 1)
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

create extension if not exists pgcrypto;

-- Profil : jetons secrets pour le lien iCal partagé et les widgets
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  ical_token text unique not null default encode(gen_random_bytes(18), 'hex'),
  widget_token text unique not null default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Calendriers abonnés par lien iCal (le calendrier « Ratio » est implicite)
create table if not exists public.calendars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default '',
  color text not null default '#5E7D35',
  url text not null,
  visible boolean not null default true,
  widget boolean not null default false,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  calendar_id uuid references public.calendars on delete cascade, -- null = calendrier Ratio
  category_id uuid references public.categories on delete set null,
  title text not null,
  all_day boolean not null default false,
  starts_at timestamptz,          -- événements avec horaire
  ends_at timestamptz,
  start_date date,                -- événements sur la journée (dates incluses)
  end_date date,
  location text,
  notes text,
  reminder_minutes int,
  countdown boolean not null default false,
  transport_mode text check (transport_mode in ('bus','car','train','avion','bateau','voiture')),
  from_label text, from_lat double precision, from_lon double precision,
  to_label text, to_lat double precision, to_lon double precision,
  external_uid text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_when check (
    (all_day and start_date is not null and end_date is not null)
    or (not all_day and starts_at is not null and ends_at is not null)
  )
);
create index if not exists events_user_idx on public.events (user_id);
create index if not exists events_calendar_idx on public.events (calendar_id);

create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  kind text not null default 'todo' check (kind in ('todo','achats','courses','chansons','autre')),
  color text not null default '#FCCCDC',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  list_id uuid not null references public.lists on delete cascade,
  text text not null,
  detail text,
  section text,
  done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists list_items_list_idx on public.list_items (list_id);

-- Accès depuis l'application (requis sur les projets créés depuis mai 2026)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on
  public.profiles, public.categories, public.calendars, public.events, public.lists, public.list_items
to authenticated, service_role;

-- Sécurité : chacun ne voit et ne modifie que ses propres lignes
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.calendars enable row level security;
alter table public.events enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

drop policy if exists "profil perso" on public.profiles;
create policy "profil perso" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['categories','calendars','events','lists','list_items'] loop
    execute format('drop policy if exists "lignes perso" on public.%I', t);
    execute format('create policy "lignes perso" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- À la création du compte : profil + catégories et listes de départ
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.categories (user_id, name, color, position) values
    (new.id, 'Voyage', '#FCCCDC', 0),
    (new.id, 'Perso', '#E4DDD3', 1),
    (new.id, 'Travail', '#702F3B', 2),
    (new.id, 'Santé', '#8DB051', 3);
  insert into public.lists (user_id, name, kind, color, position) values
    (new.id, 'À faire', 'todo', '#702F3B', 0),
    (new.id, 'Courses', 'courses', '#8DB051', 1),
    (new.id, 'Achats', 'achats', '#E4DDD3', 2),
    (new.id, 'Chansons à chanter', 'chansons', '#FCCCDC', 3);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at automatique
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();
