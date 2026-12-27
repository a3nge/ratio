-- Ratio — Outils d'autiste (suite) : enquêtes pour trancher un type, règles de simulation ajoutées par soi,
-- observations qui confirment ou contredisent les règles. Strictement personnel.

create table if not exists public.people_inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  kind text not null default 'mbti',
  candidates jsonb not null default '{}'::jsonb,   -- { INFJ: 3, INTJ: 2 } (3 probable, 2 possible, 1 peu probable)
  certitudes jsonb not null default '[]'::jsonb,   -- [{ k: 'letter', v: 'I' }, { k: 'fn', v: 'Fe', pos: 'top2' }]
  doubts jsonb not null default '[]'::jsonb,       -- [{ text, fns: ['Ti', 'Fe'] }]
  answers jsonb not null default '[]'::jsonb,      -- [{ obs, ans, note, at }]
  status text not null default 'open',
  result text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.people_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  a jsonb not null default '{}'::jsonb,            -- { field, value }
  b jsonb not null default '{}'::jsonb,
  sign text not null default '+',
  strength int not null default 2,
  modes text[] not null default '{}',
  why text,
  created_at timestamptz not null default now()
);

create table if not exists public.people_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  people uuid[] not null,
  mode text not null default 'amitie',
  verdict int not null default 1,                  -- 1 : bien passé, -1 : a frotté
  note text,
  rules jsonb not null default '[]'::jsonb,        -- règles appliquées au moment de l'observation : [{ id, sign }]
  at date not null default current_date,
  created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['people_inquiries', 'people_rules', 'people_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "personnes : les siennes" on public.%I', t);
    execute format('create policy "personnes : les siennes" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
