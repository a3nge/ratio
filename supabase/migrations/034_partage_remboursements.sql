-- Ratio — Dépenses partagées (outil à part) et remboursements attendus (onglet « Quotidien » des Comptes).
-- À lancer après 033_mes_rib_cartes.sql (SQL Editor → New query → Run). Peut être relancé sans risque.

/* ---------- Dépenses partagées ---------- */
create table if not exists public.split_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null default '#FCCCDC',
  icon text,
  created_at timestamptz not null default now()
);

-- Membres : un compte Ratio (user_id) ou un simple nom. `share` = part visée en %, par défaut.
create table if not exists public.split_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups on delete cascade,
  user_id uuid references auth.users on delete set null,
  name text not null,
  email text,
  color text not null default '#A6C888',
  share numeric(5,2) not null default 50 check (share >= 0 and share <= 100),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists split_members_user on public.split_members (group_id, user_id) where user_id is not null;

-- Catégories du groupe ; `shares` = { idMembre: % } propre à la catégorie (sinon les parts du groupe)
create table if not exists public.split_categories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups on delete cascade,
  name text not null,
  color text not null default '#E4DDD3',
  icon text,
  shares jsonb,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Dépenses ; kind 'remboursement' = paid_by verse amount à to_member (pour équilibrer)
create table if not exists public.split_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups on delete cascade,
  title text not null,
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null default current_date,
  paid_by uuid not null references public.split_members on delete cascade,
  to_member uuid references public.split_members on delete cascade,
  kind text not null default 'depense' check (kind in ('depense', 'remboursement')),
  category_id uuid references public.split_categories on delete set null,
  split jsonb,                         -- { idMembre: % } propre à cette dépense
  note text,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists split_expenses_group on public.split_expenses (group_id, spent_on desc);

create or replace function public.is_split_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.split_groups where id = gid and owner_id = (select auth.uid()))
      or exists (select 1 from public.split_members where group_id = gid and user_id = (select auth.uid()));
$$;
grant execute on function public.is_split_member(uuid) to authenticated;

alter table public.split_groups enable row level security;
drop policy if exists "partage : voir" on public.split_groups;
create policy "partage : voir" on public.split_groups for select to authenticated using (public.is_split_member(id));
drop policy if exists "partage : créer" on public.split_groups;
create policy "partage : créer" on public.split_groups for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "partage : modifier" on public.split_groups;
create policy "partage : modifier" on public.split_groups for update to authenticated using (public.is_split_member(id)) with check (public.is_split_member(id));
drop policy if exists "partage : supprimer" on public.split_groups;
create policy "partage : supprimer" on public.split_groups for delete to authenticated using (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.split_groups to authenticated;

do $$
declare t text;
begin
  foreach t in array array['split_members', 'split_categories', 'split_expenses'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "partage : tout" on public.%I', t);
    execute format('create policy "partage : tout" on public.%I for all to authenticated using (public.is_split_member(group_id)) with check (public.is_split_member(group_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
  begin execute 'alter publication supabase_realtime add table public.split_groups';
  exception when duplicate_object then null; when undefined_object then null; end;
end $$;

-- Relier un compte Ratio au groupe, par son e-mail : remplace un membre « nom seul » (p_member) ou en ajoute un
create or replace function public.split_invite(p_group uuid, p_email text, p_member uuid default null) returns json
language plpgsql security definer set search_path = public, auth as $$
declare
  target uuid;
  target_email text;
  shown text;
  row_out public.split_members;
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'Double authentification requise.'; end if;
  if not public.is_split_member(p_group) then raise exception 'Tu ne fais pas partie de ce groupe.'; end if;
  select id, email into target, target_email from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if target is null then raise exception 'Aucun compte Ratio avec l''adresse %.', trim(p_email); end if;
  if exists (select 1 from public.split_members where group_id = p_group and user_id = target) then
    raise exception 'Cette personne fait déjà partie du groupe.';
  end if;
  if p_member is not null then
    update public.split_members set user_id = target, email = target_email
      where id = p_member and group_id = p_group and user_id is null
      returning * into row_out;
    if row_out.id is null then raise exception 'Ce membre est déjà relié à un compte.'; end if;
  else
    select coalesce(nullif(trim(display_name), ''), split_part(target_email, '@', 1)) into shown from public.profiles where id = target;
    insert into public.split_members (group_id, user_id, name, email, share, position)
    values (p_group, target, coalesce(shown, split_part(target_email, '@', 1)), target_email, 0,
            (select coalesce(max(position), 0) + 1 from public.split_members where group_id = p_group))
    returning * into row_out;
  end if;
  return row_to_json(row_out);
end $$;
revoke all on function public.split_invite(uuid, text, uuid) from public;
grant execute on function public.split_invite(uuid, text, uuid) to authenticated;

/* ---------- Remboursements attendus ---------- */
create table if not exists public.reimbursements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,                 -- « Consultation dermato », « Billets de train avancés »…
  amount numeric(12,2) not null check (amount > 0),
  source text,                         -- qui doit rembourser : Sécu, mutuelle, employeur, Léa…
  kind text not null default 'autre' check (kind in ('sante', 'frais', 'pret', 'achat', 'autre')),
  spent_on date,
  expense_tx uuid references public.bank_transactions on delete set null,   -- la dépense d'origine
  expected_on date,
  received jsonb not null default '[]',   -- [{ tx, amount, date }] : virements reçus (ou saisis à la main)
  done boolean not null default false,
  note text,
  created_at timestamptz not null default now()
);
alter table public.reimbursements enable row level security;
drop policy if exists "remboursements : les siens" on public.reimbursements;
create policy "remboursements : les siens" on public.reimbursements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.reimbursements to authenticated;
