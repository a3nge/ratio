-- Ratio — catégories Perso / Rendez-vous / Travail, et lieu d'un événement situé sur la carte.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

-- Coordonnées du lieu (choisi via OpenStreetMap)
alter table public.events add column if not exists location_lat double precision;
alter table public.events add column if not exists location_lon double precision;

-- Catégories : Perso, Rendez-vous, Travail (les événements sans catégorie restent « Aucune »)
insert into public.categories (user_id, name, color, position)
select u.id, x.name, x.color, x.position
from auth.users u
cross join (values ('Perso', '#E4DDD3', 0), ('Rendez-vous', '#FCCCDC', 1), ('Travail', '#702F3B', 2)) as x(name, color, position)
where not exists (select 1 from public.categories c where c.user_id = u.id and lower(c.name) = lower(x.name));

update public.categories set color = '#E4DDD3', position = 0 where lower(name) = 'perso';
update public.categories set color = '#FCCCDC', position = 1 where lower(name) = 'rendez-vous';
update public.categories set color = '#702F3B', position = 2 where lower(name) = 'travail';

-- Anciennes catégories par défaut : leurs événements passent en « Aucune »
-- (les voyages gardent leur propre couleur dans l'agenda)
delete from public.categories where lower(name) in ('voyage', 'santé', 'sante');

-- Nouveaux comptes : mêmes catégories de départ
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.categories (user_id, name, color, position) values
    (new.id, 'Perso', '#E4DDD3', 0),
    (new.id, 'Rendez-vous', '#FCCCDC', 1),
    (new.id, 'Travail', '#702F3B', 2);
  insert into public.lists (user_id, name, kind, color, position) values
    (new.id, 'À faire', 'todo', '#702F3B', 0),
    (new.id, 'Courses', 'courses', '#8DB051', 1),
    (new.id, 'Achats', 'achats', '#E4DDD3', 2),
    (new.id, 'Chansons à chanter', 'chansons', '#FCCCDC', 3);
  return new;
end $$;
