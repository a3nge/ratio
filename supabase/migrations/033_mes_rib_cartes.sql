-- Ratio — Tes propres RIB (à côté des bénéficiaires) et tes cartes bancaires.
-- À lancer après 032_beneficiaires.sql (SQL Editor → New query → Run). Peut être relancé sans risque.
-- Par sécurité, une carte ne garde que ses 4 derniers chiffres et sa date d'expiration :
-- jamais le numéro complet ni le cryptogramme.

alter table public.payees add column if not exists mine boolean not null default false;   -- vrai : un de tes comptes

create table if not exists public.bank_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null,                 -- « Carte perso », « Carte joint »…
  bank text,
  network text,                        -- visa, mastercard, cb, amex
  last4 text check (last4 is null or last4 ~ '^[0-9]{4}$'),
  expiry text check (expiry is null or expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$'),   -- MM/AA
  holder text,
  color text not null default '#702F3B',
  account_id uuid references public.payees on delete set null,   -- le compte (un de tes RIB) relié
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.bank_cards enable row level security;
drop policy if exists "cartes : les siennes" on public.bank_cards;
create policy "cartes : les siennes" on public.bank_cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.bank_cards to authenticated;
