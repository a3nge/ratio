-- Ratio — synchronisation automatique des calendriers abonnés toutes les 30 minutes.
-- Avant d'exécuter : remplace VOTRE-PROJET et VOTRE-SECRET (le même que le secret CRON_SECRET des fonctions).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('ratio-ical-sync') where exists (select 1 from cron.job where jobname = 'ratio-ical-sync');

select cron.schedule(
  'ratio-ical-sync',
  '*/30 * * * *',
  $$
  select net.http_post(
    url := 'https://VOTRE-PROJET.supabase.co/functions/v1/ical-sync',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'VOTRE-SECRET'),
    body := '{}'::jsonb
  );
  $$
);
