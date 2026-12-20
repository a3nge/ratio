-- Ratio — menus : temps de préparation approximatif d'un plat (en minutes)
-- (le choix « menus libres » ou « attribués » de chaque semaine est gardé dans les préférences du profil)
alter table public.meals add column if not exists prep_minutes int check (prep_minutes is null or prep_minutes > 0);
