begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #142. Seed: branch A admin ...0001-...0001, branch A seller ...0001-...0004 owns customer
-- 5...0001; branch B seller ...0002-...0004 and branch B admin ...0002-...0001.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select lives_ok($sql$select public.registrar_visita_sin_compra('50000000-0000-0000-0000-000000000001', 'no_estaba', null)$sql$,
  'The seller logs a visit without purchase to their customer');
select throws_ok($sql$select public.registrar_visita_sin_compra('50000000-0000-0000-0000-000000000001', 'otro', '  ')$sql$,
  '22023', null, 'Reason "otro" needs a description');
select throws_ok($sql$select public.registrar_visita_sin_compra('50000000-0000-0000-0000-000000000001', 'inventado', null)$sql$,
  '22023', null, 'An unknown reason is rejected');
select throws_ok($sql$insert into public.visitas_sin_compra (cliente_id, vendedor_id, sucursal_id, motivo)
  values ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0001-000000000004', '10000000-0000-0000-0000-000000000001', 'cerrado')$sql$,
  '42501', null, 'Visits are only written through the RPC');
select is((select count(*)::int from public.visitas_sin_compra), 1, 'The seller sees their visit');

reset role;
select pg_temp.como('20000000-0000-0000-0002-000000000004');
set local role authenticated;
select throws_ok($sql$select public.registrar_visita_sin_compra('50000000-0000-0000-0000-000000000001', 'cerrado', null)$sql$,
  'P0002', null, 'A seller cannot log a visit to another route''s customer');
select is((select count(*)::int from public.visitas_sin_compra), 0, 'Another seller does not see the visit');

reset role;
select pg_temp.como('20000000-0000-0000-0002-000000000001');
set local role authenticated;
select is((select count(*)::int from public.visitas_sin_compra), 0, 'Another branch administrator does not see the visit');

reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select is((select count(*)::int from public.visitas_sin_compra), 1, 'The branch administrator sees the visit');
select throws_ok($sql$select public.registrar_visita_sin_compra('50000000-0000-0000-0000-000000000001', 'cerrado', null)$sql$,
  '42501', null, 'Only sellers log visits');
select is((select ultima_visita from public.clientes_seguimiento() where cliente_id = '50000000-0000-0000-0000-000000000001') is not null,
  true, 'Customer follow-up shows the last visit without purchase');

select * from finish();
rollback;
