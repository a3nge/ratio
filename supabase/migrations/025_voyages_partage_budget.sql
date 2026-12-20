-- Ratio — voyages : répartition des dépenses (payé par, pour qui), valise par personne,
-- activités affichées ou non dans l'agenda ; Journée : coordonnées du lieu d'une tâche.

-- Voyageurs sans compte Ratio (en plus des personnes invitées) : [{ id, name, color }]
alter table public.trips add column if not exists travelers jsonb not null default '[]'::jsonb;

-- Qui a payé, et pour qui : split = { mode: 'egal' | 'parts' | 'montants', ids: [...], values: { id: nombre } }
alter table public.expenses add column if not exists paid_by text;
alter table public.expenses add column if not exists split jsonb;
alter table public.expenses add column if not exists is_transfer boolean not null default false;  -- remboursement entre voyageurs
alter table public.bookings add column if not exists paid_by text;
alter table public.bookings add column if not exists split jsonb;

-- Valise de chacun (vide = valise commune)
alter table public.packing add column if not exists owner text;

-- Activité de voyage visible ou non dans l'agenda
alter table public.events add column if not exists show_in_agenda boolean not null default true;

-- Lieu d'une tâche de la Journée trouvé sur OpenStreetMap
alter table public.day_tasks add column if not exists place_lat double precision;
alter table public.day_tasks add column if not exists place_lon double precision;
