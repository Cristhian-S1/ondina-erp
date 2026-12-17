begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- HU-16 (#64). Synthetic coordinates only.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
delete from public.ubicaciones_vendedores;

-- Outside working hours nothing is stored.
update public.configuracion set valor = '00:00' where clave in ('gps_jornada_inicio', 'gps_jornada_fin');
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select is(public.registrar_ubicacion(-18.5, -70.3, 12), false, 'Outside working hours the position is not stored');
reset role;
select is((select count(*)::int from public.ubicaciones_vendedores), 0, 'Nothing stored outside hours');

-- Within hours: one point, then throttled for two minutes.
update public.configuracion set valor = '00:00' where clave = 'gps_jornada_inicio';
update public.configuracion set valor = '23:59:59' where clave = 'gps_jornada_fin';
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select is(public.registrar_ubicacion(-18.4783219, -70.3126001, 15), true, 'Within hours the seller position is stored');
select is(public.registrar_ubicacion(-18.48, -70.31, 15), false, 'A second point within two minutes is skipped');
select results_eq($$select latitud, longitud, precision_m from public.ubicaciones_vendedores$$,
  $$values (-18.478322::numeric, -70.312600::numeric, 15)$$, 'The seller reads back only their own rounded point');
select throws_ok($$select public.registrar_ubicacion(-91, -70, 5)$$, '22023', null, 'Invalid coordinates are rejected');
select throws_ok($$insert into public.ubicaciones_vendedores(vendedor_id, latitud, longitud) values ('20000000-0000-0000-0001-000000000004', -18, -70)$$,
  '42501', null, 'Direct inserts are refused');
reset role;

-- Bodega cannot share or read positions; branch A admin reads them, branch B admin does not.
select pg_temp.como('20000000-0000-0000-0001-000000000002');
set local role authenticated;
select throws_ok($$select public.registrar_ubicacion(-18.5, -70.3, 5)$$, '42501', null, 'Only sellers share their position');
select is((select count(*)::int from public.ubicaciones_vendedores), 0, 'Bodega reads no positions');
reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select is((select count(*)::int from public.ubicaciones_vendedores), 1, 'The branch admin reads the route');
reset role;
select pg_temp.como('20000000-0000-0000-0002-000000000001');
set local role authenticated;
select is((select count(*)::int from public.ubicaciones_vendedores), 0, 'Another branch admin reads nothing');
reset role;

select ok((select command like '%30 days%' from cron.job where jobname = 'retencion-ubicaciones-vendedores'),
  'Positions are kept 30 days');

select * from finish();
rollback;
