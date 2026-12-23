-- Ratio — Dépenses partagées : le magasin d'une dépense (en plus de ce qui a été acheté).
-- À lancer après 034_partage_remboursements.sql (SQL Editor → New query → Run). Peut être relancé sans risque.
alter table public.split_expenses add column if not exists shop text;
