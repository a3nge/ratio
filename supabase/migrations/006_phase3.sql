-- Ratio — phase 3 : notifications et widgets.
-- 1) Colle tout ce fichier dans Supabase > SQL Editor > New query.
-- 2) En bas, remplace VOTRE-PROJET et VOTRE-SECRET (le même secret CRON_SECRET que pour l'iCal).
-- 3) Clique sur "Run".

-- Réglages de notification dans le profil
alter table public.profiles add column if not exists timezone text not null default 'Europe/Paris';
alter table public.profiles add column if not exists morning_digest boolean not null default false;
alter table public.profiles add column if not exists booking_alerts boolean not null default true;

-- Appareils abonnés aux notifications
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now()
);

-- Clés de notification (créées automatiquement par la fonction « push », jamais lisibles depuis l'app)
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  vapid jsonb not null,
  created_at timestamptz not null default now()
);

-- Rappels déjà envoyés (évite les doublons)
create table if not exists public.reminders_sent (
  kind text not null,
  ref_id text not null,
  fire_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (kind, ref_id, fire_at)
);

alter table public.push_subscriptions enable row level security;
alter table public.push_config enable row level security;
alter table public.reminders_sent enable row level security;

drop policy if exists "lignes perso" on public.push_subscriptions;
create policy "lignes perso" on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "double authentification" on public.push_subscriptions;
create policy "double authentification" on public.push_subscriptions as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

grant select, insert, update, delete on public.push_subscriptions to authenticated, service_role;
grant select, insert, update, delete on public.push_config, public.reminders_sent to service_role;

-- Vérification des rappels chaque minute
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('ratio-push') where exists (select 1 from cron.job where jobname = 'ratio-push');
select cron.schedule(
  'ratio-push',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://VOTRE-PROJET.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'VOTRE-SECRET'),
    body := '{"action":"tick"}'::jsonb
  );
  $$
);

-- Nettoyage hebdomadaire de l'historique des rappels
select cron.unschedule('ratio-push-cleanup') where exists (select 1 from cron.job where jobname = 'ratio-push-cleanup');
select cron.schedule('ratio-push-cleanup', '0 4 * * 1', $$ delete from public.reminders_sent where sent_at < now() - interval '30 days'; $$);
