-- Ratio — sous-tâches dans les listes.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
alter table public.list_items add column if not exists parent_id uuid references public.list_items (id) on delete cascade;
alter table public.list_items add column if not exists ordered boolean not null default false; -- sous-tâches dans l'ordre d'exécution
create index if not exists list_items_parent_idx on public.list_items (parent_id);
