-- Ratio — Outils d'autiste : relier une fiche au compte Ratio de la personne (par son e-mail).
alter table public.people add column if not exists account_email text;

-- Vérifie qu'un compte Ratio existe pour cette adresse (sans rien révéler d'autre)
create or replace function public.ratio_account_exists(p_email text) returns boolean
language sql security definer set search_path = public, auth stable as $$
  select exists (select 1 from auth.users where lower(email) = lower(trim(p_email)));
$$;
revoke all on function public.ratio_account_exists(text) from public;
grant execute on function public.ratio_account_exists(text) to authenticated;
