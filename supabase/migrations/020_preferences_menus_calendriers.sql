-- Ratio — préférences (accueil, couleurs enregistrées), menus de la semaine sans jour,
-- calendriers partagés sans doublons.
-- À coller dans Supabase > SQL Editor > New query, puis "Run". Peut être relancé sans risque.

-- 1. Préférences de l'utilisateur : modules de l'accueil (ordre, couleurs, masqués), couleurs enregistrées
alter table public.profiles add column if not exists prefs jsonb not null default '{}'::jsonb;

-- 2. Menus : un plat peut être prévu pour la semaine sans jour précis (slot « semaine », date = lundi)
alter table public.meals drop constraint if exists meals_slot_check;
alter table public.meals add constraint meals_slot_check check (slot in ('midi', 'diner', 'semaine'));

-- 3. Calendriers abonnés : un événement n'existe qu'une fois par calendrier
--    (deux synchronisations en même temps ne peuvent plus le dupliquer)
delete from public.events a
  using public.events b
  where a.calendar_id is not null
    and a.calendar_id = b.calendar_id
    and a.external_uid = b.external_uid
    and a.ctid > b.ctid;
alter table public.events add column if not exists synced_at timestamptz;
create unique index if not exists events_calendar_uid_key on public.events (calendar_id, external_uid);
