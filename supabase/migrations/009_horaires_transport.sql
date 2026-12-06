-- Ratio — heures de départ et d'arrivée d'un transport, indépendantes du début et de la fin de l'événement.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
alter table public.events add column if not exists depart_at timestamptz;
alter table public.events add column if not exists arrive_at timestamptz;
