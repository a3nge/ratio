-- Ratio — menus d'un voyage : les repas prévus pendant un voyage partagé sont visibles et modifiables
-- par toutes les personnes du voyage (ils restent dans les Menus de la personne qui a créé le voyage).
create or replace function public.in_shared_trip(owner uuid, d date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.trips t
    join public.shares s on s.kind = 'trip' and s.trip_id = t.id and s.user_id = (select auth.uid())
    where t.user_id = owner and d between t.start_date and t.end_date
  );
$$;
grant execute on function public.in_shared_trip(uuid, date) to authenticated;

drop policy if exists "repas du voyage" on public.meals;
create policy "repas du voyage" on public.meals for all to authenticated
  using (public.in_shared_trip(user_id, date)) with check (public.in_shared_trip(user_id, date));
