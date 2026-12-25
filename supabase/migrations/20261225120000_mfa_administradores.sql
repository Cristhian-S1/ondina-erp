-- An administrator who enrolled a second factor only holds the role in an aal2 session, so a stolen
-- password alone reads and writes nothing through the API. Every administrator policy and RPC goes through
-- private.es_rol (es_admin_global calls it too), so this is the single enforcement point.
-- Administrators without a verified factor keep access: the app makes them enroll before entering, and
-- requiring aal2 here would add nothing (whoever holds that password could enroll a factor of their own).
create or replace function private.es_rol(p_rol text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles
    where id = (select auth.uid()) and activo and rol = p_rol)
    and (p_rol <> 'administrador'
      or coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors
        where user_id = (select auth.uid()) and status = 'verified'));
$$;
