-- Ratio — double authentification obligatoire (Google Authenticator).
-- À exécuter dans Supabase > SQL Editor, APRÈS 001_ratio.sql.
-- Les données ne sont lisibles et modifiables qu'avec une session validée par le code (niveau « aal2 »),
-- même si quelqu'un connaissait ton mot de passe.

do $$
declare t text;
begin
  foreach t in array array['profiles','categories','calendars','events','lists','list_items'] loop
    execute format('drop policy if exists "double authentification" on public.%I', t);
    execute format(
      'create policy "double authentification" on public.%I as restrictive for all to authenticated '
      || 'using ((select auth.jwt() ->> ''aal'') = ''aal2'') with check ((select auth.jwt() ->> ''aal'') = ''aal2'')', t);
  end loop;
end $$;

-- En cas de perte du téléphone : pour réinitialiser Google Authenticator, exécute
--   delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'TON-EMAIL');
-- puis reconnecte-toi : Ratio te proposera de le configurer à nouveau.
