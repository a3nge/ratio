-- Ratio — Photos de profil partout : les membres du foyer (Ménage) et des groupes de dépenses partagées
-- font aussi partie des « personnes avec qui tu partages », donc leur photo et leur nom s'affichent.
-- À lancer après 029_menage.sql et 034_partage_remboursements.sql (SQL Editor → New query → Run). Peut être relancé.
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
    -- Foyer du Ménage
    union select h2.user_id from public.house_members h1 join public.house_members h2 on h2.household_id = h1.household_id where h1.user_id = (select id from me) and h2.user_id is not null
    union select h2.user_id from public.households h join public.house_members h2 on h2.household_id = h.id where h.owner_id = (select id from me) and h2.user_id is not null
    union select h.owner_id from public.households h join public.house_members h1 on h1.household_id = h.id where h1.user_id = (select id from me)
    -- Groupes de dépenses partagées
    union select s2.user_id from public.split_members s1 join public.split_members s2 on s2.group_id = s1.group_id where s1.user_id = (select id from me) and s2.user_id is not null
    union select s2.user_id from public.split_groups g join public.split_members s2 on s2.group_id = g.id where g.owner_id = (select id from me) and s2.user_id is not null
    union select g.owner_id from public.split_groups g join public.split_members s1 on s1.group_id = g.id where s1.user_id = (select id from me)
  )
  select u.id, u.email::text, p.display_name, p.pronouns, p.color, p.avatar
  from ids join auth.users u on u.id = ids.id left join public.profiles p on p.id = u.id
  where coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;
revoke all on function public.collaborators() from public;
grant execute on function public.collaborators() to authenticated;
