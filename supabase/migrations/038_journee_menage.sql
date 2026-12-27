-- Ratio — relier des tâches de Ménage à une activité de la Journée.
-- À lancer dans Supabase (SQL Editor → New query → Run). Peut être relancé sans risque.
alter table public.day_tasks add column if not exists house_task_ids uuid[] not null default '{}';
