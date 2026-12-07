-- Ratio — charges régulières modifiables et dépenses prévues (hypothèses).
-- À coller dans Supabase > SQL Editor > New query, puis "Run".

-- Charges et revenus réguliers : corrections des détections automatiques, ou ajouts à la main
create table if not exists public.bank_recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text,                          -- marchand détecté (vide pour un ajout manuel)
  label text,
  amount numeric(12, 2),             -- négatif = charge, positif = revenu
  day int check (day between 1 and 31),
  kind text check (kind in ('abonnement', 'charge', 'revenu')),
  account_id uuid references public.bank_accounts on delete set null,
  ignored boolean not null default false, -- « ce n'est pas régulier »
  manual boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, key)
);

-- Dépenses ou rentrées prévues, activables comme hypothèses dans les prévisions
create table if not exists public.bank_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null,
  amount numeric(12, 2) not null,    -- négatif = dépense prévue
  date date not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['bank_recurring', 'bank_plans'] loop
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
