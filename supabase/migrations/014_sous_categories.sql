-- Ratio — sous-catégories d'événements (ex. Travail → Réunions) et ordre des listes.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
alter table public.categories add column if not exists parent_id uuid references public.categories (id) on delete cascade;
create index if not exists categories_parent_idx on public.categories (parent_id);
