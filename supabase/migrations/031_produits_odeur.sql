-- Ratio — Ménage : l'odeur d'un produit d'entretien (citron, lavande, sans parfum…).
-- À lancer après 030_menage_produits.sql (SQL Editor → New query → Run). Peut être relancé sans risque.
alter table public.house_products add column if not exists scent text;
