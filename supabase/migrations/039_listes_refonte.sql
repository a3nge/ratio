-- Ratio — Refonte des listes : types de listes (champs renommables, statuts), étiquettes communes,
-- dossiers (sous-dossiers, partage) et listes intelligentes.
-- À lancer dans Supabase (SQL Editor → New query → Run). Peut être relancé sans risque.
-- Les listes existantes continuent de fonctionner telles quelles : elles prennent le type intégré de leur ancien « kind ».

-- 1. Types de listes -------------------------------------------------------------------------------
-- key = clé d'un type intégré (todo, courses, achats, chansons, bucket, recettes, autre) dont tu as modifié les réglages ;
-- key vide = type que tu as créé.
create table if not exists public.list_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text,
  base text not null default 'autre',
  name text not null,
  icon text,
  color text,
  description text,
  fields jsonb not null default '[]'::jsonb,        -- [{ id, kind, label, show, hidden, native, options }]
  status_mode text not null default 'check',        -- check | status
  statuses jsonb not null default '[]'::jsonb,      -- [{ id, label, color }] ; la dernière étape = fait
  position int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists list_types_key_idx on public.list_types (user_id, key) where key is not null;

alter table public.lists add column if not exists type_ref text;     -- clé d'un type intégré ou id d'un type perso
alter table public.lists add column if not exists group_by text;     -- '' (groupes), status, tag, field:<id>
alter table public.list_items add column if not exists fields jsonb not null default '{}'::jsonb;
alter table public.list_items add column if not exists status text;
alter table public.list_items add column if not exists tags text[] not null default '{}';

alter table public.list_types enable row level security;
drop policy if exists "types : les siens" on public.list_types;
create policy "types : les siens" on public.list_types for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Une liste partagée qui utilise ton type perso : la personne invitée peut le lire
drop policy if exists "types : listes partagées" on public.list_types;
create policy "types : listes partagées" on public.list_types for select to authenticated
  using (exists (select 1 from public.lists l where l.type_ref = list_types.id::text and public.is_list_member(l.id)));
grant select, insert, update, delete on public.list_types to authenticated;

-- 2. Étiquettes communes à toutes les listes (couleur et ordre ; les éléments portent le nom) ------
create table if not exists public.list_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null default '#7EC4EE',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists list_tags_name_idx on public.list_tags (user_id, name);
alter table public.list_tags enable row level security;
drop policy if exists "étiquettes : les siennes" on public.list_tags;
create policy "étiquettes : les siennes" on public.list_tags for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.list_tags to authenticated;

-- 3. Dossiers (avec sous-dossiers) ------------------------------------------------------------------
create table if not exists public.list_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  parent_id uuid references public.list_folders(id) on delete cascade,
  name text not null,
  color text,
  icon text,
  share_emails text[] not null default '{}',   -- dossier partagé : ses listes sont partagées avec ces personnes
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.lists add column if not exists folder_id uuid references public.list_folders(id) on delete set null;
alter table public.list_folders enable row level security;
drop policy if exists "dossiers : les siens" on public.list_folders;
create policy "dossiers : les siens" on public.list_folders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Dossier partagé : les personnes invitées sur une de ses listes voient le dossier (et son dossier parent)
create or replace function public.can_see_folder(fid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.lists l where public.is_list_member(l.id)
    and (l.folder_id = fid or exists (select 1 from public.list_folders c where c.id = l.folder_id and c.parent_id = fid)));
$$;
grant execute on function public.can_see_folder(uuid) to authenticated;
drop policy if exists "dossiers : partagés" on public.list_folders;
create policy "dossiers : partagés" on public.list_folders for select to authenticated using (public.can_see_folder(id));
grant select, insert, update, delete on public.list_folders to authenticated;

-- 4. Listes intelligentes : des règles, rien de stocké en double ------------------------------------
create table if not exists public.smart_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text,                                  -- listes prêtes à l'emploi : en-retard, aujourdhui, pour-moi
  name text not null,
  icon text,
  color text,
  rules jsonb not null default '[]'::jsonb,  -- [{ field, op, value }]
  scope jsonb not null default '{}'::jsonb,  -- { folder_id } ou { type_ref } ; vide = toutes les listes
  hidden boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists smart_lists_key_idx on public.smart_lists (user_id, key) where key is not null;
alter table public.smart_lists enable row level security;
drop policy if exists "listes intelligentes : les siennes" on public.smart_lists;
create policy "listes intelligentes : les siennes" on public.smart_lists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.smart_lists to authenticated;

-- Mises à jour en direct (listes partagées)
do $$ begin
  begin alter publication supabase_realtime add table public.list_folders; exception when duplicate_object then null; when undefined_object then null; end;
end $$;
