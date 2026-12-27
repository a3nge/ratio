-- Ratio — Valise : contenants (valises, sacs, trousses, pochettes…) rangés les uns dans les autres.
-- Un contenant est une ligne de la valise (is_box) ; chaque ligne peut être rangée dans un contenant (parent_id).
alter table public.packing add column if not exists is_box boolean not null default false;
alter table public.packing add column if not exists parent_id uuid references public.packing(id) on delete set null;
alter table public.packing add column if not exists color text;
alter table public.packing add column if not exists icon text;
create index if not exists packing_parent_idx on public.packing(parent_id);

-- Ancien « Rangé dans » : chaque bagage utilisé dans un voyage devient un contenant de ce voyage
with used as (
  select distinct p.trip_id, p.owner, p.luggage_id
  from public.packing p
  where p.luggage_id is not null and not p.is_box
), boxes as (
  insert into public.packing (user_id, trip_id, text, done, position, owner, is_box, luggage_id, color, icon)
  select t.user_id, u.trip_id, l.name, false, 0, u.owner, true, l.id, l.color, l.icon
  from used u
  join public.luggage l on l.id = u.luggage_id
  join public.trips t on t.id = u.trip_id
  returning id, trip_id, owner, luggage_id
)
update public.packing p
set parent_id = b.id, luggage_id = null
from boxes b
where not p.is_box and p.luggage_id = b.luggage_id and p.trip_id = b.trip_id and p.owner is not distinct from b.owner;
