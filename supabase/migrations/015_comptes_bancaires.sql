-- Ratio — comptes bancaires (lecture seule, via Enable Banking).
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
-- Mêmes protections que le reste : chacun ne voit que ses lignes, et seulement après la double authentification.

-- Une connexion = un accès autorisé à une banque (renouvelable, 180 jours au plus)
create table if not exists public.bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  aspsp_name text not null,
  aspsp_country text not null,
  logo text,
  state text,                       -- jeton aléatoire du parcours d'autorisation
  session_id text,                  -- session Enable Banking (inutilisable sans la clé privée du serveur)
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'error')),
  valid_until timestamptz,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

-- Chaque compte de la banque, affiché à part
create table if not exists public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  connection_id uuid not null references public.bank_connections on delete cascade,
  ident text not null,              -- identifiant stable du compte d'une autorisation à l'autre
  uid text,                         -- identifiant du compte dans la session en cours
  bank_name text,
  name text,                        -- nom donné par la banque
  custom_name text,                 -- nom choisi dans Ratio
  iban text,
  product text,
  account_type text,                -- CACC courant, SVGS épargne, CARD carte…
  currency text not null default 'EUR',
  balance numeric(14, 2),
  balance_at timestamptz,
  color text,
  hidden boolean not null default false, -- exclu des totaux
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, ident)
);

-- Opérations (montant signé : négatif = dépense)
create table if not exists public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  account_id uuid not null references public.bank_accounts on delete cascade,
  ext_id text not null,
  status text not null default 'BOOK',   -- BOOK comptabilisée, PDNG à venir
  booking_date date not null,
  value_date date,
  amount numeric(14, 2) not null,
  currency text not null default 'EUR',
  raw_label text,
  counterparty text,
  mcc text,
  custom_label text,                -- libellé corrigé
  custom_category text,             -- catégorie corrigée
  note text,
  created_at timestamptz not null default now(),
  unique (account_id, ext_id)
);
create index if not exists bank_transactions_account_date on public.bank_transactions (account_id, booking_date desc);

-- Règles apprises : « Netflix → Abonnements, toujours »
create table if not exists public.bank_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pattern text not null,
  category text,
  label text,
  created_at timestamptz not null default now(),
  unique (user_id, pattern)
);

-- Enveloppes mensuelles par catégorie
create table if not exists public.bank_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, category)
);

do $$
declare t text;
begin
  foreach t in array array['bank_connections', 'bank_accounts', 'bank_transactions', 'bank_rules', 'bank_budgets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lignes perso" on public.%I', t);
    execute format('create policy "lignes perso" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('drop policy if exists "double authentification" on public.%I', t);
    execute format(
      'create policy "double authentification" on public.%I as restrictive for all to authenticated '
      || 'using ((select auth.jwt() ->> ''aal'') = ''aal2'') with check ((select auth.jwt() ->> ''aal'') = ''aal2'')', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Synchronisation automatique 4 fois par jour (limite européenne des accès sans ta présence).
-- Remplace VOTRE-PROJET et VOTRE-SECRET (le même CRON_SECRET que pour l'iCal et les notifications).
select cron.unschedule('ratio-bank-sync') where exists (select 1 from cron.job where jobname = 'ratio-bank-sync');
select cron.schedule(
  'ratio-bank-sync',
  '17 5,11,17,23 * * *',
  $$
  select net.http_post(
    url := 'https://VOTRE-PROJET.supabase.co/functions/v1/bank',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'VOTRE-SECRET'),
    body := '{"action":"sync"}'::jsonb
  );
  $$
);
