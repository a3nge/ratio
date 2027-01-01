-- Voyages : un voyage peut rester une esquisse, avec des dates indicatives « à fixer »
alter table public.trips add column if not exists dates_tbd boolean not null default false;
