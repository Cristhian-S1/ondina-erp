begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- HU-11/12/14/15/17. Seed: global admin ...0000-...0001, branch A admin ...0001-...0001,
-- branch B admin ...0002-...0001, branch A seller ...0001-...0004.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t as select
  '20000000-0000-0000-0000-000000000001'::uuid admin_global,
  '20000000-0000-0000-0001-000000000001'::uuid admin_a,
  '20000000-0000-0000-0002-000000000001'::uuid admin_b,
  '20000000-0000-0000-0001-000000000004'::uuid seller_a,
  null::uuid producto, null::uuid venta, (now() at time zone 'America/Santiago')::date hoy;
grant select, update on t to authenticated;

-- A sale today, so reports and customer follow-up have data.
select pg_temp.como((select seller_a from t));
set local role authenticated;
update t set venta = public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":2,"precio_unitario":1000,"envases_recibidos":0}]'::jsonb,
  0, null, null, null, null);
select throws_ok($sql$select public.reporte_ventas((select hoy from t), (select hoy from t))$sql$, '42501', null, 'A seller cannot see reports');
select throws_ok($sql$select * from public.clientes_seguimiento()$sql$, '42501', null, 'A seller cannot see customer follow-up');

-- HU-17 catalog: only the global administrator edits.
reset role;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select throws_ok($sql$select public.guardar_producto(null,'Bidón prueba','agua',null,1500,true)$sql$, '42501', null, 'A branch administrator cannot edit the catalog');
select throws_ok($sql$select public.nueva_regla_comision('agua',7,null)$sql$, '42501', null, 'A branch administrator cannot change commissions');
select throws_ok($sql$select public.configurar_dias_inactividad(10)$sql$, '42501', null, 'A branch administrator cannot change the inactivity period');

-- HU-14 report: branch A admin sees the sale; branch B admin does not (RLS).
select is((public.reporte_ventas((select hoy from t), (select hoy from t))->>'ventas')::int >= 1, true, 'Branch A admin report counts the sale');
select is(jsonb_array_length(public.reporte_ventas((select hoy from t), (select hoy from t), 'mes')->'por_vendedor') >= 1, true, 'Report groups by seller');
select throws_ok($sql$select public.reporte_ventas((select hoy from t), (select hoy from t) - 1)$sql$, '22023', null, 'An inverted range is rejected');
select throws_ok($sql$select public.reporte_ventas((select hoy from t), (select hoy from t), 'anio')$sql$, '22023', null, 'An unknown grouping is rejected');
select ok((select bool_and(s.sucursal_id = '10000000-0000-0000-0000-000000000001') from public.clientes_seguimiento('10000000-0000-0000-0000-000000000002') s),
  'A branch administrator only sees their own branch customers, whatever branch they ask for');
select is((select inactivo from public.clientes_seguimiento() where cliente_id = '50000000-0000-0000-0000-000000000001'), false,
  'A customer who bought today is not inactive');

reset role;
select pg_temp.como((select admin_b from t));
set local role authenticated;
select is((public.reporte_ventas((select hoy from t), (select hoy from t), 'dia', null, (select seller_a from t))->>'ventas')::int, 0,
  'Branch B admin cannot see branch A sales in reports');

-- Global administrator writes.
reset role;
select pg_temp.como((select admin_global from t));
set local role authenticated;
update t set producto = public.guardar_producto(null,'Bidón prueba 8L','agua',null,1500,true);
select is((select precio_base from public.productos where id = (select producto from t)), 1500::numeric, 'Global admin creates a product');
select lives_ok($sql$select public.guardar_producto((select producto from t),'Bidón prueba 8L','agua',null,1800,false)$sql$, 'Global admin edits and deactivates a product');
select is((select activo from public.productos where id = (select producto from t)), false, 'The product is deactivated, not deleted');
select throws_ok($sql$select public.guardar_producto(null,'Bidón prueba 8L','agua',null,1500,true)$sql$, '22023', null, 'Duplicate product names are rejected');
select throws_ok($sql$select public.guardar_producto(null,'X','agua',null,1500,true)$sql$, '22023', null, 'A too-short name is rejected');
select throws_ok($sql$select public.guardar_producto('40000000-0000-0000-0000-000000000001','Agua','hielo',null,1000,true)$sql$, 'P0001', null, 'The type of a product with sales is historical');
-- #139: wholesale and apartment prices are optional per product.
select lives_ok($sql$select public.guardar_producto((select producto from t),'Bidón prueba 8L','agua',null,1500,true,1000,2000)$sql$, 'Global admin sets wholesale and apartment prices');
select is((select array[precio_mayor, precio_departamento] from public.productos where id = (select producto from t)), array[1000,2000]::numeric[], 'Both list prices are stored');
select throws_ok($sql$select public.guardar_producto((select producto from t),'Bidón prueba 8L','agua',null,1500,true,-1,null)$sql$, '22023', null, 'A negative wholesale price is rejected');

select throws_ok($sql$select public.nueva_regla_comision('agua',null,null)$sql$, '22023', null, 'A rule needs a percentage or a fixed amount');
select throws_ok($sql$select public.nueva_regla_comision('agua',150,null)$sql$, '22023', null, 'A percentage over 100 is rejected');
select lives_ok($sql$select public.nueva_regla_comision('agua',7,50)$sql$, 'Global admin sets a new water rule');
select is((select count(*) from public.reglas_comision where tipo_producto = 'agua' and vigente_hasta is null), 1::bigint, 'Only one open water rule remains');
select is((select porcentaje from public.reglas_comision where tipo_producto = 'agua' and vigente_hasta is null), 7::numeric, 'The open rule is the new one');

select throws_ok($sql$select public.configurar_dias_inactividad(0)$sql$, '22023', null, 'Zero days is rejected');
select lives_ok($sql$select public.configurar_dias_inactividad(10)$sql$, 'Global admin sets the inactivity period');
select is((select max(dias_configurados) from public.clientes_seguimiento()), 10, 'Follow-up uses the configured period');
select ok((select count(distinct sucursal_id) from public.clientes_seguimiento()) >= 1, 'Global admin sees customers of every branch');

reset role;
select ok(exists(select 1 from public.auditoria where tabla = 'productos' and registro_id = (select producto from t)), 'Catalog changes are audited');
select * from finish();
rollback;
