-- Ratio — collaboration (à lancer après 021_listes_partagees.sql) :
--   profil visible par les personnes avec qui tu partages (nom, pronoms, couleur, photo) ;
--   voyages et semaines de menus partagés ;
--   menus : nombre de personnes et catégorie d'un repas ;
--   Journée : catégories d'actions et actions dérivées.

/* ---------- Profil ---------- */
alter table public.profiles add column if not exists pronouns text;
alter table public.profiles add column if not exists color text;
alter table public.profiles add column if not exists avatar text;      -- petite photo (data URL JPEG, ~200 px)

/* ---------- Menus et Journée ---------- */
alter table public.meals add column if not exists servings int check (servings is null or servings between 1 and 99);
alter table public.meals add column if not exists category text;       -- nom de la catégorie (sa couleur est choisie par chacun)
alter table public.day_presets add column if not exists kind text not null default 'action' check (kind in ('action', 'categorie'));
alter table public.day_presets add column if not exists parent_id uuid references public.day_presets on delete set null;

/* ---------- Partages : un voyage, ou une semaine de menus ---------- */
create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('trip', 'menu_week')),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  trip_id uuid references public.trips on delete cascade,
  week_start date,                          -- semaine de menus : premier jour
  mode text,                                -- semaine de menus : 'libres' ou 'attribues'
  user_id uuid not null references auth.users on delete cascade,
  email text not null,
  owner_email text,
  created_at timestamptz not null default now(),
  check ((kind = 'trip' and trip_id is not null) or (kind = 'menu_week' and week_start is not null))
);
create unique index if not exists shares_trip_user on public.shares (trip_id, user_id) where kind = 'trip';
create unique index if not exists shares_week_user on public.shares (owner_id, week_start, user_id) where kind = 'menu_week';
create index if not exists shares_user on public.shares (user_id);

create or replace function public.is_trip_member(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shares where kind = 'trip' and trip_id = tid and user_id = (select auth.uid()));
$$;
create or replace function public.is_trip_participant(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips where id = tid and user_id = (select auth.uid())) or public.is_trip_member(tid);
$$;
-- Un repas de « owner » à la date d est-il dans une semaine qu'il partage avec moi ?
create or replace function public.in_shared_week(owner uuid, d date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shares where kind = 'menu_week' and owner_id = owner and user_id = (select auth.uid())
    and d >= week_start and d < week_start + 7);
$$;
grant execute on function public.is_trip_member(uuid), public.is_trip_participant(uuid), public.in_shared_week(uuid, date) to authenticated;

alter table public.shares enable row level security;
drop policy if exists "partages visibles" on public.shares;
create policy "partages visibles" on public.shares for select to authenticated
  using (owner_id = (select auth.uid()) or user_id = (select auth.uid())
    or (kind = 'trip' and public.is_trip_member(trip_id)));
drop policy if exists "partages modifiables" on public.shares;
create policy "partages modifiables" on public.shares for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "retirer ou partir" on public.shares;
create policy "retirer ou partir" on public.shares for delete to authenticated
  using (owner_id = (select auth.uid()) or user_id = (select auth.uid()));
drop policy if exists "double authentification" on public.shares;
create policy "double authentification" on public.shares as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
grant select, update, delete on public.shares to authenticated;
grant all on public.shares to service_role;

-- Voyages : la personne invitée voit et modifie le voyage (pas le supprimer)
drop policy if exists "voyage partagé : lire" on public.trips;
create policy "voyage partagé : lire" on public.trips for select to authenticated using (public.is_trip_member(id));
drop policy if exists "voyage partagé : modifier" on public.trips;
create policy "voyage partagé : modifier" on public.trips for update to authenticated
  using (public.is_trip_member(id)) with check (public.is_trip_member(id));

-- Réservations, budget, valise : tout le monde sur le voyage ; jamais dans le voyage d'un inconnu
do $$
declare t text;
begin
  foreach t in array array['bookings', 'expenses', 'packing'] loop
    execute format('drop policy if exists "voyage partagé" on public.%I', t);
    execute format('create policy "voyage partagé" on public.%I for all to authenticated using (public.is_trip_participant(trip_id)) with check (public.is_trip_participant(trip_id))', t);
    execute format('drop policy if exists "voyage accessible" on public.%I', t);
    execute format('create policy "voyage accessible" on public.%I as restrictive for all to authenticated using (public.is_trip_participant(trip_id)) with check (public.is_trip_participant(trip_id))', t);
  end loop;
end $$;

-- Programme du voyage (événements rattachés) : partagé ; l'événement « voyage » de chacun reste à lui
drop policy if exists "programme partagé" on public.events;
create policy "programme partagé" on public.events for all to authenticated
  using (trip_id is not null and coalesce(external_uid, '') not like 'trip:%' and public.is_trip_participant(trip_id))
  with check (trip_id is not null and coalesce(external_uid, '') not like 'trip:%' and public.is_trip_participant(trip_id));

-- Semaines de menus partagées : les repas restent à la personne qui partage, l'invitée les voit et les modifie
drop policy if exists "semaine partagée" on public.meals;
create policy "semaine partagée" on public.meals for all to authenticated
  using (public.in_shared_week(user_id, date)) with check (public.in_shared_week(user_id, date));

/* ---------- Inviter par adresse e-mail ---------- */
create or replace function public.share_item(p_kind text, p_trip uuid, p_week date, p_mode text, p_email text) returns json
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
  target uuid;
  target_email text;
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'Double authentification requise.'; end if;
  if p_kind = 'trip' then
    if not exists (select 1 from public.trips where id = p_trip and user_id = me) then
      raise exception 'Seule la personne qui a créé le voyage peut inviter.';
    end if;
  elsif p_kind <> 'menu_week' or p_week is null then
    raise exception 'Partage inconnu.';
  end if;
  select id, email into target, target_email from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if target is null then raise exception 'Aucun compte Ratio avec l''adresse %.', trim(p_email); end if;
  if target = me then raise exception 'C''est ton adresse.'; end if;
  if p_kind = 'trip' then
    insert into public.shares (kind, owner_id, trip_id, user_id, email, owner_email)
    values ('trip', me, p_trip, target, target_email, auth.jwt() ->> 'email') on conflict do nothing;
  else
    insert into public.shares (kind, owner_id, week_start, mode, user_id, email, owner_email)
    values ('menu_week', me, p_week, coalesce(p_mode, 'attribues'), target, target_email, auth.jwt() ->> 'email') on conflict do nothing;
  end if;
  return (select row_to_json(s) from public.shares s
    where s.user_id = target and s.kind = p_kind
      and ((p_kind = 'trip' and s.trip_id = p_trip) or (p_kind = 'menu_week' and s.owner_id = me and s.week_start = p_week)) limit 1);
end $$;
revoke all on function public.share_item(text, uuid, date, text, text) from public;
grant execute on function public.share_item(text, uuid, date, text, text) to authenticated;

/* ---------- Les profils des personnes avec qui je partage quelque chose ---------- */
create or replace function public.collaborators() returns table (id uuid, email text, display_name text, pronouns text, color text, avatar text)
language sql stable security definer set search_path = public, auth as $$
  with me as (select auth.uid() as id),
  ids as (
    select id from me
    union select m.user_id from public.list_members m join public.lists l on l.id = m.list_id where l.user_id = (select id from me)
    union select l.user_id from public.list_members m join public.lists l on l.id = m.list_id where m.user_id = (select id from me)
    union select m2.user_id from public.list_members m join public.list_members m2 on m2.list_id = m.list_id where m.user_id = (select id from me)
    union select s.user_id from public.shares s where s.owner_id = (select id from me)
    union select s.owner_id from public.shares s where s.user_id = (select id from me)
    union select s2.user_id from public.shares s join public.shares s2 on s2.kind = 'trip' and s2.trip_id = s.trip_id where s.kind = 'trip' and s.user_id = (select id from me)
    union select s2.user_id from public.shares s join public.shares s2 on s2.kind = 'menu_week' and s2.owner_id = s.owner_id and s2.week_start = s.week_start
      where s.kind = 'menu_week' and s.user_id = (select id from me)
  )
  select u.id, u.email::text, p.display_name, p.pronouns, p.color, p.avatar
  from ids join auth.users u on u.id = ids.id left join public.profiles p on p.id = u.id
  where coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;
revoke all on function public.collaborators() from public;
grant execute on function public.collaborators() to authenticated;

/* ---------- Mises à jour en direct ---------- */
do $$
declare t text;
begin
  foreach t in array array['shares', 'trips', 'bookings', 'expenses', 'packing', 'meals'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;
