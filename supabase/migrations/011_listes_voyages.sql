-- Ratio — durée et date limite des tâches, adresses OpenStreetMap des voyages, transports de voyage par étapes.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

-- Listes : temps d'exécution (en minutes) et date limite
alter table public.list_items add column if not exists duration_minutes int;
alter table public.list_items add column if not exists due_date date;

-- Voyages : coordonnées de la destination
alter table public.trips add column if not exists destination_lat double precision;
alter table public.trips add column if not exists destination_lon double precision;

-- Réservations : adresse (logement, activité…) et transports en étapes aller / retour
alter table public.bookings add column if not exists address text;
alter table public.bookings add column if not exists address_lat double precision;
alter table public.bookings add column if not exists address_lon double precision;
alter table public.bookings add column if not exists legs jsonb;
alter table public.bookings drop constraint if exists bookings_kind_check;
alter table public.bookings add constraint bookings_kind_check
  check (kind in ('transport','vol','train','bus','hebergement','location','activite','autre'));

-- Anciens vols, trains et bus : deviennent des transports avec une première étape
update public.bookings
set legs = jsonb_build_array(jsonb_build_object(
      'id', 'l0', 'direction', 'aller',
      'mode', case kind when 'vol' then 'avion' when 'train' then 'train' else 'bus' end,
      'line', '',
      'depart_at', case when date is null or nullif(time, '') is null then null
                        else to_char((date + time::time) at time zone 'Europe/Paris' at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end,
      'arrive_at', null, 'from', null, 'to', null)),
    kind = 'transport'
where kind in ('vol', 'train', 'bus') and legs is null;
