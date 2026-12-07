-- Ratio — photo de couverture et lien (site ou e-mail) sur les éléments de liste.
-- À coller dans Supabase > SQL Editor > New query, puis "Run" (sans risque si tu l'as déjà lancé).
-- La photo est réduite dans l'application avant l'envoi et reste protégée
-- par les mêmes règles que le reste de tes données (ligne personnelle + double authentification).
alter table public.list_items add column if not exists cover text;
alter table public.list_items add column if not exists link text;
alter table public.lists drop column if exists cover; -- la couverture est par élément, plus par liste
