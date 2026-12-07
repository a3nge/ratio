-- Ratio — photo de couverture des listes et lien (site ou e-mail) sur les éléments.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
-- La photo est réduite dans l'application avant l'envoi (≈ 60 à 120 Ko) et reste protégée
-- par les mêmes règles que le reste de tes données (ligne personnelle + double authentification).
alter table public.lists add column if not exists cover text;
alter table public.list_items add column if not exists link text;
