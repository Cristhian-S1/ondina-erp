begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Seed: branch A admin ...0001-...0001, branch A seller ...0001-...0004.
create or replace function pg_temp.como(p_user uuid, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object(
           'sub', p_user, 'role', 'authenticated', 'aal', p_aal))::text, true);
$$;
create or replace function pg_temp.factor(p_user uuid, p_status auth.factor_status) returns void language sql as $$
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
  values (gen_random_uuid(), p_user, p_status::text, 'totp', p_status, now(), now(), 'x');
$$;

select pg_temp.como('20000000-0000-0000-0001-000000000001', 'aal1');
select ok(private.es_rol('administrador'), 'An administrator without a factor keeps the role');

select pg_temp.factor('20000000-0000-0000-0001-000000000001', 'unverified');
select ok(private.es_rol('administrador'), 'An unfinished enrollment does not lock the administrator out');

select pg_temp.factor('20000000-0000-0000-0001-000000000001', 'verified');
select ok(not private.es_rol('administrador'), 'With a verified factor, a password-only session loses the role');
select ok(not private.es_admin_global(), 'es_admin_global follows es_rol');
set local role authenticated;
select is((select count(*) from public.clientes), 0::bigint, 'A password-only session reads no customers');
select is((select count(*) from public.perfiles), 1::bigint, 'It still reads its own profile, which the app needs to ask for the code');
select throws_ok($$select * from public.listar_usuarios(null)$$, '42501', null, 'A password-only session cannot list users');
reset role;

select pg_temp.como('20000000-0000-0000-0001-000000000001', null);
select ok(not private.es_rol('administrador'), 'A token without the aal claim counts as password-only');

select pg_temp.como('20000000-0000-0000-0001-000000000001', 'aal2');
select ok(private.es_rol('administrador'), 'A session verified with the second factor has the role');
set local role authenticated;
select cmp_ok((select count(*) from public.clientes), '>', 0::bigint, 'and reads its customers');
reset role;

select pg_temp.como('20000000-0000-0000-0001-000000000004', 'aal1');
select pg_temp.factor('20000000-0000-0000-0001-000000000004', 'verified');
select ok(private.es_rol('vendedor'), 'Other roles are not affected');

select * from finish();
rollback;
