-- Ratio — listes partagées : inviter une autre personne qui a un compte Ratio sur une liste.
-- Les deux voient et modifient la liste et ses éléments ; seule la personne qui l'a créée peut la supprimer ou gérer les invités.

create table if not exists public.list_members (
  list_id uuid not null references public.lists on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  email text not null,                       -- adresse de la personne invitée (pour l'afficher)
  owner_email text,                          -- adresse de la personne qui partage (pour l'afficher à l'invitée)
  invited_by uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index if not exists list_members_user on public.list_members (user_id);

-- Fonctions d'appartenance (security definer : évite que les règles des deux tables s'appellent en boucle)
create or replace function public.is_list_owner(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lists where id = lid and user_id = (select auth.uid()));
$$;
create or replace function public.is_list_member(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.list_members where list_id = lid and user_id = (select auth.uid()));
$$;
grant execute on function public.is_list_owner(uuid), public.is_list_member(uuid) to authenticated;

-- Invitations : la personne qui a créé la liste voit et retire les invités ; une invitée voit les siennes et peut partir
alter table public.list_members enable row level security;
drop policy if exists "membres visibles" on public.list_members;
create policy "membres visibles" on public.list_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_list_owner(list_id) or public.is_list_member(list_id));
drop policy if exists "retirer ou partir" on public.list_members;
create policy "retirer ou partir" on public.list_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_list_owner(list_id));
drop policy if exists "double authentification" on public.list_members;
create policy "double authentification" on public.list_members as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
grant select, delete on public.list_members to authenticated;
grant all on public.list_members to service_role;

-- Listes : une invitée peut voir et modifier (nom, couleur…), pas supprimer
drop policy if exists "liste partagée : lire" on public.lists;
create policy "liste partagée : lire" on public.lists for select to authenticated using (public.is_list_member(id));
drop policy if exists "liste partagée : modifier" on public.lists;
create policy "liste partagée : modifier" on public.lists for update to authenticated
  using (public.is_list_member(id)) with check (public.is_list_member(id));

-- Éléments : tout le monde sur la liste peut ajouter, cocher, modifier, retirer (y compris ce que l'autre a ajouté)
drop policy if exists "liste partagée" on public.list_items;
create policy "liste partagée" on public.list_items for all to authenticated
  using (public.is_list_owner(list_id) or public.is_list_member(list_id))
  with check (public.is_list_owner(list_id) or public.is_list_member(list_id));

-- Un élément appartient toujours à une liste qu'on possède ou qu'on partage (on ne peut rien glisser dans la liste d'un inconnu)
drop policy if exists "liste accessible" on public.list_items;
create policy "liste accessible" on public.list_items as restrictive for all to authenticated
  using (public.is_list_owner(list_id) or public.is_list_member(list_id))
  with check (public.is_list_owner(list_id) or public.is_list_member(list_id));

-- Inviter par adresse e-mail (le compte doit exister dans Ratio)
create or replace function public.share_list(p_list uuid, p_email text) returns json
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
  target uuid;
  target_email text;
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'Double authentification requise.'; end if;
  if not exists (select 1 from public.lists where id = p_list and user_id = me) then
    raise exception 'Seule la personne qui a créé la liste peut inviter.';
  end if;
  select id, email into target, target_email from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if target is null then raise exception 'Aucun compte Ratio avec l''adresse %.', trim(p_email); end if;
  if target = me then raise exception 'C''est ton adresse : la liste est déjà à toi.'; end if;
  insert into public.list_members (list_id, user_id, email, owner_email, invited_by)
  values (p_list, target, target_email, auth.jwt() ->> 'email', me)
  on conflict (list_id, user_id) do nothing;
  return json_build_object('list_id', p_list, 'user_id', target, 'email', target_email, 'owner_email', auth.jwt() ->> 'email');
end $$;
revoke all on function public.share_list(uuid, text) from public;
grant execute on function public.share_list(uuid, text) to authenticated;

-- Mises à jour en direct entre les personnes d'une même liste
do $$
begin
  begin alter publication supabase_realtime add table public.list_items; exception when duplicate_object then null; when undefined_object then null; end;
  begin alter publication supabase_realtime add table public.lists; exception when duplicate_object then null; when undefined_object then null; end;
  begin alter publication supabase_realtime add table public.list_members; exception when duplicate_object then null; when undefined_object then null; end;
end $$;
