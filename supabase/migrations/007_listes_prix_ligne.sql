-- Ratio — prix des éléments de liste (en €, exact, environ ou fourchette) et ligne de bus / car.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

alter table public.list_items add column if not exists price_min numeric(10,2);
alter table public.list_items add column if not exists price_max numeric(10,2);
alter table public.list_items add column if not exists price_approx boolean not null default false;

alter table public.events add column if not exists transport_line text;
