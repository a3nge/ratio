-- Ratio — Ménage : un foyer, ses membres (comptes Ratio ou personnes sans compte), ses pièces et ses tâches
-- récurrentes, l'historique de qui a fait quoi, et les échanges pour garder l'équilibre.
-- À lancer dans Supabase (SQL Editor → New query → Run). Peut être relancé sans risque.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default 'Mon foyer',
  -- { "auto": true, "tolerance": 5 } : compensation automatique et écart toléré (minutes)
  settings jsonb not null default '{"auto": true, "tolerance": 5}',
  created_at timestamptz not null default now()
);

create table if not exists public.house_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  user_id uuid references auth.users on delete set null,   -- vide : personne sans compte
  name text not null,
  email text,
  color text not null default '#E4DDD3',
  prefs jsonb not null default '[]',                         -- tâches classées de la préférée à la moins aimée
  position int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists house_members_user on public.house_members (household_id, user_id) where user_id is not null;

create table if not exists public.house_rooms (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name text not null,
  icon text,
  color text not null default '#E4DDD3',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.house_tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  room_id uuid references public.house_rooms on delete set null,
  title text not null,
  icon text,
  color text not null default '#9CCFEA',
  duration int not null default 15,                 -- minutes
  due date,                                         -- prochaine fois (vide : tâche unique déjà faite)
  before_days int not null default 0,               -- peut être faite jusqu'à n jours avant
  after_days int not null default 0,                -- … et jusqu'à n jours après
  every int not null default 1,                     -- 0 : une seule fois
  unit text not null default 'semaines' check (unit in ('jours', 'semaines', 'mois')),
  from_done boolean not null default true,          -- la suivante se cale sur le jour où elle est faite
  mode text not null default 'membre' check (mode in ('membre', 'tour', 'libre')),
  assignee uuid references public.house_members on delete set null,
  rotation uuid[] not null default '{}',            -- ordre du tour de rôle
  turn int not null default 0,
  next_assignee uuid references public.house_members on delete set null,  -- pour la prochaine fois seulement (échange)
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.house_done (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  task_id uuid references public.house_tasks on delete cascade,
  member_id uuid references public.house_members on delete set null,   -- vide : à plusieurs
  assigned uuid references public.house_members on delete set null,    -- qui était prévu
  due date,                                                             -- la date prévue de cette fois-là
  minutes int not null default 0,
  done_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.house_swaps (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  helper uuid references public.house_members on delete cascade,   -- a fait à la place de…
  debtor uuid references public.house_members on delete cascade,   -- … qui rend le temps
  minutes int not null default 0,
  items jsonb not null default '[]',      -- [{ task_id, title, due, minutes }] passées de helper à debtor
  remaining int not null default 0,       -- minutes encore à rendre au prochain échange
  done_id uuid references public.house_done on delete cascade,
  created_at timestamptz not null default now()
);

-- Fait partie du foyer ?
create or replace function public.is_house_member(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.households where id = hid and owner_id = (select auth.uid()))
      or exists (select 1 from public.house_members where household_id = hid and user_id = (select auth.uid()));
$$;
grant execute on function public.is_house_member(uuid) to authenticated;

alter table public.households enable row level security;
drop policy if exists "foyer : voir" on public.households;
create policy "foyer : voir" on public.households for select to authenticated using (public.is_house_member(id));
drop policy if exists "foyer : créer" on public.households;
create policy "foyer : créer" on public.households for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "foyer : modifier" on public.households;
create policy "foyer : modifier" on public.households for update to authenticated using (public.is_house_member(id)) with check (public.is_house_member(id));
drop policy if exists "foyer : supprimer" on public.households;
create policy "foyer : supprimer" on public.households for delete to authenticated using (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.households to authenticated;

do $$
declare t text;
begin
  foreach t in array array['house_members', 'house_rooms', 'house_tasks', 'house_done', 'house_swaps'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "foyer : tout" on public.%I', t);
    execute format('create policy "foyer : tout" on public.%I for all to authenticated using (public.is_house_member(household_id)) with check (public.is_house_member(household_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
  begin execute 'alter publication supabase_realtime add table public.households';
  exception when duplicate_object then null; when undefined_object then null; end;
end $$;

-- Inviter un compte Ratio dans le foyer, par son adresse e-mail
create or replace function public.house_invite(p_household uuid, p_email text) returns json
language plpgsql security definer set search_path = public, auth as $$
declare
  target uuid;
  target_email text;
  shown text;
  row_out public.house_members;
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'Double authentification requise.'; end if;
  if not public.is_house_member(p_household) then raise exception 'Tu ne fais pas partie de ce foyer.'; end if;
  select id, email into target, target_email from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if target is null then raise exception 'Aucun compte Ratio avec l''adresse %.', trim(p_email); end if;
  if exists (select 1 from public.house_members where household_id = p_household and user_id = target) then
    raise exception 'Cette personne fait déjà partie du foyer.';
  end if;
  select coalesce(nullif(trim(display_name), ''), split_part(target_email, '@', 1)) into shown from public.profiles where id = target;
  insert into public.house_members (household_id, user_id, name, email, color, position)
  values (p_household, target, coalesce(shown, split_part(target_email, '@', 1)), target_email, '#A6C888',
          (select coalesce(max(position), 0) + 1 from public.house_members where household_id = p_household))
  returning * into row_out;
  return row_to_json(row_out);
end $$;
revoke all on function public.house_invite(uuid, text) from public;
grant execute on function public.house_invite(uuid, text) to authenticated;
