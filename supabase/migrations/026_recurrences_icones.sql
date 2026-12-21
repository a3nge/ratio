-- Ratio — événements répétés et icônes des listes
-- recurrence = { freq: 'daily' | 'weekly' | 'monthly' | 'yearly', interval, byday: [0-6], until: 'AAAA-MM-JJ', count }
alter table public.events add column if not exists recurrence jsonb;
-- Dates supprimées d'une série : ['AAAA-MM-JJ', …]
alter table public.events add column if not exists exdates jsonb;
-- Icône d'une liste (même bibliothèque que la Journée : « ph:… », « mdi:… »)
alter table public.lists add column if not exists icon text;
