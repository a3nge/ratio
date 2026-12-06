-- Ratio — trajets à étapes : aller et retour, chacun avec un ou plusieurs moyens de transport.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
alter table public.events add column if not exists legs jsonb;

-- Reprend les transports déjà saisis comme première étape du trajet aller
update public.events
set legs = jsonb_build_array(jsonb_build_object(
  'id', 'l0', 'direction', 'aller', 'mode', transport_mode, 'line', coalesce(transport_line, ''),
  'depart_at', depart_at, 'arrive_at', arrive_at,
  'from', case when from_label is null then null else jsonb_build_object('label', from_label, 'lat', from_lat, 'lon', from_lon) end,
  'to', case when to_label is null then null else jsonb_build_object('label', to_label, 'lat', to_lat, 'lon', to_lon) end
))
where transport_mode is not null and legs is null;
