-- Ratio — Voyages : trajets à part (réservation facultative), trajet à pied, programme en esquisse.

-- 1. Trajet à pied (et à vélo), dans les voyages comme dans les événements classiques
alter table public.events drop constraint if exists events_transport_mode_check;
alter table public.events add constraint events_transport_mode_check
  check (transport_mode = any (array['bus','car','train','avion','bateau','voiture','pied','velo']));

-- 2. Un trajet n'est pas forcément une réservation : « reservation = false » le garde hors de la liste des réservations
alter table public.bookings add column if not exists reservation boolean not null default true;

-- 3. Éléments du programme : idées (esquisse) ou éléments prévus, avec lieu et montant facultatifs
create table if not exists public.trip_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  trip_id uuid not null references public.trips on delete cascade,
  kind text not null default 'activite' check (kind in ('activite','depense','repas','visite','autre')),
  title text not null,
  status text not null default 'idee' check (status in ('idee','prevu')),
  day date,
  moment text check (moment is null or moment in ('matin','midi','apres_midi','soir')),
  time text,
  place text,
  place_lat double precision,
  place_lon double precision,
  amount numeric,
  category text not null default 'divers' check (category in ('transport','logement','repas','activites','divers')),
  paid boolean not null default false,
  paid_by text,
  split jsonb,
  note text,
  position double precision not null default 0,
  event_id uuid references public.events on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trip_items_trip_idx on public.trip_items (trip_id);
create index if not exists trip_items_user_idx on public.trip_items (user_id);
create index if not exists trip_items_event_idx on public.trip_items (event_id);

alter table public.trip_items enable row level security;
drop policy if exists "lignes perso" on public.trip_items;
create policy "lignes perso" on public.trip_items for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "voyage partagé" on public.trip_items;
create policy "voyage partagé" on public.trip_items for all to authenticated using (public.is_trip_participant(trip_id)) with check (public.is_trip_participant(trip_id));
drop policy if exists "voyage accessible" on public.trip_items;
create policy "voyage accessible" on public.trip_items as restrictive for all to authenticated using (public.is_trip_participant(trip_id)) with check (public.is_trip_participant(trip_id));
drop policy if exists "double authentification" on public.trip_items;
create policy "double authentification" on public.trip_items as restrictive for all to authenticated using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'trip_items') then
    alter publication supabase_realtime add table public.trip_items;
  end if;
end $$;

-- Droits d’accès (sans eux, l’app ne voit pas la table)
grant select, insert, update, delete on public.trip_items to authenticated;
grant select, insert, update, delete on public.trip_items to service_role;
