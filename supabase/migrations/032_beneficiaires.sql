-- Ratio — Bénéficiaires : les RIB des personnes et organismes à qui tu fais des virements,
-- pour les avoir sous la main quand ta banque ne permet pas de les enregistrer.
-- À lancer dans Supabase (SQL Editor → New query → Run). Peut être relancé sans risque.

create table if not exists public.payees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,            -- titulaire du compte
  iban text not null,            -- sans espaces, en majuscules
  bic text,
  bank text,                     -- nom de la banque
  label text,                    -- à quoi il sert : loyer, remboursement…
  reference text,                -- libellé ou référence à reporter dans le virement
  amount numeric,                -- montant habituel
  color text not null default '#E4DDD3',
  icon text,
  favorite boolean not null default false,
  used_at timestamptz,           -- dernière fois copié
  created_at timestamptz not null default now()
);

alter table public.payees enable row level security;
drop policy if exists "bénéficiaires : les siens" on public.payees;
create policy "bénéficiaires : les siens" on public.payees for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.payees to authenticated;
