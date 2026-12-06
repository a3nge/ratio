-- Ratio — autorise l'application (et les fonctions iCal) à accéder aux tables.
-- Nécessaire sur les projets Supabase créés depuis mai 2026, où les nouvelles tables
-- ne sont plus accessibles par défaut. Les règles de sécurité (RLS) restent appliquées :
-- chacun ne voit que ses propres données, et seulement après le code Google Authenticator.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on
  public.profiles,
  public.categories,
  public.calendars,
  public.events,
  public.lists,
  public.list_items
to authenticated, service_role;
