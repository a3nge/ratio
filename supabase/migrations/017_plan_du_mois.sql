-- Ratio — plan du mois : brouillon de revenus et de blocs de dépenses, validable pour un mois.
-- À coller dans Supabase > SQL Editor > New query, puis "Run".
create table if not exists public.bank_month_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),   -- mois planifié, ex. 2027-01
  status text not null default 'draft' check (status in ('draft', 'validated')),
  target_left numeric(12, 2),                            -- reste à vivre visé (facultatif)
  data jsonb not null default '{}'::jsonb,               -- { incomes: [...], blocks: [...] }
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, month)
);
alter table public.bank_month_plans enable row level security;
drop policy if exists "lignes perso" on public.bank_month_plans;
create policy "lignes perso" on public.bank_month_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "double authentification" on public.bank_month_plans;
create policy "double authentification" on public.bank_month_plans as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
grant select, insert, update, delete on public.bank_month_plans to authenticated;
grant all on public.bank_month_plans to service_role;
