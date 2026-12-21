-- Ratio — Journée : activité reliée à un repas des Menus ou à un Soin, et Journée partagée activité par activité.
-- À lancer après 024_collaboration.sql (SQL Editor → New query → Run). Peut être relancé sans risque.

/* ---------- 1. Liens d'une activité ---------- */
alter table public.day_tasks add column if not exists meal_id uuid references public.meals on delete set null;
alter table public.day_tasks add column if not exists routine_id uuid references public.routines on delete set null;
-- Personnes avec qui cette activité est partagée (parmi celles à qui on a partagé sa Journée)
alter table public.day_tasks add column if not exists shared_with uuid[] not null default '{}';
create index if not exists day_tasks_shared_with on public.day_tasks using gin (shared_with);

/* ---------- 2. Partager sa Journée avec quelqu'un ---------- */
alter table public.shares drop constraint if exists shares_kind_check;
alter table public.shares add constraint shares_kind_check check (kind in ('trip', 'menu_week', 'day'));
alter table public.shares drop constraint if exists shares_check;
alter table public.shares add constraint shares_check check (
  (kind = 'trip' and trip_id is not null) or (kind = 'menu_week' and week_start is not null) or kind = 'day');
create unique index if not exists shares_day_user on public.shares (owner_id, user_id) where kind = 'day';

-- La Journée de « owner » m'est-elle partagée ?
create or replace function public.is_day_shared(owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shares where kind = 'day' and owner_id = owner and user_id = (select auth.uid()));
$$;
grant execute on function public.is_day_shared(uuid) to authenticated;

-- Une activité partagée se voit et se modifie (heure, fait, sous-tâches) ; seule la personne qui l'a créée la supprime.
drop policy if exists "activité partagée : lire" on public.day_tasks;
create policy "activité partagée : lire" on public.day_tasks for select to authenticated
  using ((select auth.uid()) = any (shared_with) and public.is_day_shared(user_id));
drop policy if exists "activité partagée : modifier" on public.day_tasks;
create policy "activité partagée : modifier" on public.day_tasks for update to authenticated
  using ((select auth.uid()) = any (shared_with) and public.is_day_shared(user_id))
  with check ((select auth.uid()) = any (shared_with) and public.is_day_shared(user_id));

-- Une activité ne change jamais de propriétaire, et seule sa créatrice choisit avec qui elle est partagée
create or replace function public.day_task_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.user_id <> old.user_id then raise exception 'Une activité ne change pas de propriétaire.'; end if;
  if old.user_id <> (select auth.uid()) and new.shared_with is distinct from old.shared_with then
    raise exception 'Seule la personne qui a créé l''activité choisit avec qui la partager.';
  end if;
  return new;
end $$;
drop trigger if exists day_task_guard on public.day_tasks;
create trigger day_task_guard before update on public.day_tasks for each row execute function public.day_task_guard();

/* ---------- 3. Inviter par adresse e-mail (voyage, semaine de menus ou Journée) ---------- */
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
  elsif p_kind = 'menu_week' then
    if p_week is null then raise exception 'Partage inconnu.'; end if;
  elsif p_kind <> 'day' then
    raise exception 'Partage inconnu.';
  end if;
  select id, email into target, target_email from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if target is null then raise exception 'Aucun compte Ratio avec l''adresse %.', trim(p_email); end if;
  if target = me then raise exception 'C''est ton adresse.'; end if;
  if p_kind = 'trip' then
    insert into public.shares (kind, owner_id, trip_id, user_id, email, owner_email)
    values ('trip', me, p_trip, target, target_email, auth.jwt() ->> 'email') on conflict do nothing;
  elsif p_kind = 'menu_week' then
    insert into public.shares (kind, owner_id, week_start, mode, user_id, email, owner_email)
    values ('menu_week', me, p_week, coalesce(p_mode, 'attribues'), target, target_email, auth.jwt() ->> 'email') on conflict do nothing;
  else
    insert into public.shares (kind, owner_id, user_id, email, owner_email)
    values ('day', me, target, target_email, auth.jwt() ->> 'email') on conflict do nothing;
  end if;
  return (select row_to_json(s) from public.shares s
    where s.user_id = target and s.kind = p_kind
      and ((p_kind = 'trip' and s.trip_id = p_trip)
        or (p_kind = 'menu_week' and s.owner_id = me and s.week_start = p_week)
        or (p_kind = 'day' and s.owner_id = me)) limit 1);
end $$;
revoke all on function public.share_item(text, uuid, date, text, text) from public;
grant execute on function public.share_item(text, uuid, date, text, text) to authenticated;

/* ---------- 4. Mises à jour en direct ---------- */
do $$
begin
  begin execute 'alter publication supabase_realtime add table public.day_tasks';
  exception when duplicate_object then null; when undefined_object then null; end;
end $$;
