-- Ratio — Soin : date de rachat prévue d'un produit
alter table public.routine_products add column if not exists restock_on date;
