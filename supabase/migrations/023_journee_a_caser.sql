-- Ratio — Journée : activités « à caser », sans jour (cette semaine ou plus tard), à placer ensuite sur un jour
alter table public.day_tasks alter column date drop not null;
-- Semaine visée (son lundi) ; vide avec une date vide = « plus tard »
alter table public.day_tasks add column if not exists backlog_week date;
