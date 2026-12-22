-- Ratio — Tes propres RIB, tes cartes bancaires, et les événements masqués du lien iCal partagé.
-- À lancer après 032_beneficiaires.sql (SQL Editor → New query → Run). Peut être relancé sans risque,
-- même si tu as lancé une version précédente de ce fichier.

alter table public.payees add column if not exists mine boolean not null default false;   -- vrai : un de tes comptes

create table if not exists public.bank_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null,                 -- « Carte perso », « Carte joint »…
  bank text,
  network text,                        -- visa, mastercard, cb, amex
  last4 text,
  expiry text,                         -- MM/AA
  holder text,
  color text not null default '#702F3B',
  account_id uuid references public.payees on delete set null,   -- le compte (un de tes RIB) relié
  position int not null default 0,
  created_at timestamptz not null default now()
);
-- Numéro complet et cryptogramme, pour les copier (visibles seulement par toi, comme le reste)
alter table public.bank_cards add column if not exists number text;
alter table public.bank_cards add column if not exists cvv text;
alter table public.bank_cards drop constraint if exists bank_cards_last4_check;
alter table public.bank_cards drop constraint if exists bank_cards_expiry_check;
alter table public.bank_cards drop constraint if exists bank_cards_number_check;
alter table public.bank_cards drop constraint if exists bank_cards_cvv_check;
alter table public.bank_cards add constraint bank_cards_number_check check (number is null or number ~ '^[0-9]{12,19}$');
alter table public.bank_cards add constraint bank_cards_cvv_check check (cvv is null or cvv ~ '^[0-9]{3,4}$');
alter table public.bank_cards add constraint bank_cards_expiry_check check (expiry is null or expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$');

alter table public.bank_cards enable row level security;
drop policy if exists "cartes : les siennes" on public.bank_cards;
create policy "cartes : les siennes" on public.bank_cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.bank_cards to authenticated;

-- Événement masqué du lien iCal partagé : 'masque' (absent du lien) ou 'occupe' (créneau « Occupé » sans détails)
alter table public.events add column if not exists ical_hidden text;
alter table public.events drop constraint if exists events_ical_hidden_check;
alter table public.events add constraint events_ical_hidden_check check (ical_hidden is null or ical_hidden in ('masque', 'occupe'));
