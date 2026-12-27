-- Ratio — Outils d'autiste : bibliothèque de personnes (privée), liens entre elles, coffre de chiffrement.
-- Tout est strictement personnel : chaque ligne n'est visible que par son propriétaire, jamais partageable.

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  is_me boolean not null default false,
  avatar jsonb not null default '{}'::jsonb,   -- options de l'avatar dessiné
  photo text,                                  -- petite photo recadrée (data URL), privée
  use_photo boolean not null default false,
  data jsonb not null default '{}'::jsonb,     -- champs : { id: { v, src: dit|obs|sup, at: AAAA-MM-JJ } }
  secret text,                                 -- partie Santé, chiffrée sur l'appareil (AES-GCM), illisible ici
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.people_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  a uuid not null references public.people(id) on delete cascade,
  b uuid not null references public.people(id) on delete cascade,
  kind text not null default 'ami',            -- famille, ami, couple, ex, travail, connaissance, tension
  intensity int not null default 2,            -- 1 à 3
  note text,
  created_at timestamptz not null default now()
);

-- Coffre : la clé de chiffrement, protégée par le code et éventuellement par Face ID (clé d'accès)
create table if not exists public.people_vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() unique references auth.users on delete cascade,
  salt text not null,
  iter int not null default 310000,
  wrapped_code text not null,
  passkeys jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['people', 'people_links', 'people_vault'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "personnes : les siennes" on public.%I', t);
    execute format('create policy "personnes : les siennes" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
