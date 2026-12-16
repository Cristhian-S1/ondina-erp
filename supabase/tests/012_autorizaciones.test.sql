begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #61/#140/#144. Seed: branch A admin ...0001-...0001, branch B admin ...0002-...0001,
-- branch A seller ...0001-...0004, branch A customer 5...0001, product 4...0001 (price 1000).
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t (venta uuid, gasto uuid);
insert into t values (null, null);
grant select, update on t to authenticated;
alter table public.gastos_extras disable trigger gastos_comprobante_obligatorio_b7;

-- #140: the seller cannot discount; the branch administrator applies it afterwards.
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select throws_ok($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":2,"precio_unitario":1000,"envases_recibidos":0}]'::jsonb,
  100, null, null, null, null)$sql$, '42501', null, 'A seller cannot register a discount');
update t set venta = public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":2,"precio_unitario":1000,"envases_recibidos":0}]'::jsonb,
  0, null, null, null, null);
select throws_ok($sql$select public.aplicar_descuento_venta((select venta from t), 100, 'Cliente frecuente')$sql$,
  '42501', null, 'A seller cannot apply a discount');

reset role;
select pg_temp.como('20000000-0000-0000-0002-000000000001');
set local role authenticated;
select throws_ok($sql$select public.aplicar_descuento_venta((select venta from t), 100, 'Cliente frecuente')$sql$,
  'P0002', null, 'Another branch administrator cannot discount this sale');

reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select throws_ok($sql$select public.aplicar_descuento_venta((select venta from t), 2001, 'Cliente frecuente')$sql$,
  '22023', null, 'A discount above the sale total is rejected');
select throws_ok($sql$select public.aplicar_descuento_venta((select venta from t), 100, 'x')$sql$,
  '22023', null, 'A discount needs a reason');
select lives_ok($sql$select public.aplicar_descuento_venta((select venta from t), 500, 'Cliente frecuente')$sql$,
  'The branch administrator applies a discount');
select is((select total from public.ventas where id = (select venta from t)), 1500::numeric, 'The total is recalculated');

-- #144: expenses start pending even if the client sends another state; only approved ones count.
reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
insert into public.gastos_extras(id, sucursal_id, vendedor_id, tipo, monto, motivo, creado_por, estado)
values ('61000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0001-000000000004',
  'combustible', 5000, 'Bencina', '20000000-0000-0000-0001-000000000004', 'aprobado');
select is((select estado from public.gastos_extras where id = '61000000-0000-0000-0000-000000000001'), 'pendiente',
  'A new expense is pending regardless of the state sent');
select throws_ok($sql$select public.revisar_gasto('61000000-0000-0000-0000-000000000001', true)$sql$,
  '42501', null, 'A seller cannot approve expenses');

reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select throws_ok($sql$select public.revisar_gasto('61000000-0000-0000-0000-000000000001', false, null)$sql$,
  '22023', null, 'A rejection needs a reason');
select lives_ok($sql$select public.revisar_gasto('61000000-0000-0000-0000-000000000001', true)$sql$, 'The administrator approves');
select is((select estado from public.gastos_extras where id = '61000000-0000-0000-0000-000000000001'), 'aprobado', 'Approved');
select throws_ok($sql$select public.revisar_gasto('61000000-0000-0000-0000-000000000001', false, 'Duplicado')$sql$,
  '22023', null, 'An expense is reviewed once');

-- #61: a sale from a previous day can be cancelled; its units return to bodega, not to the load.
reset role;
insert into public.ventas(id, sucursal_id, vendedor_id, cliente_id, metodo_pago, creado_por, creado_en)
values ('64000000-0000-0000-0000-000000000901', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0001-000000000004',
  '50000000-0000-0000-0000-000000000001', 'efectivo', '20000000-0000-0000-0001-000000000004', now() - interval '3 days');
insert into public.venta_detalles(venta_id, producto_id, cantidad, precio_unitario)
values ('64000000-0000-0000-0000-000000000901', '40000000-0000-0000-0000-000000000001', 4, 1000);
create temporary table antes as select
  (select cantidad from public.stock_bodega where sucursal_id = '10000000-0000-0000-0000-000000000001' and producto_id = '40000000-0000-0000-0000-000000000001') bodega,
  (select cantidad from public.carga_vendedor where vendedor_id = '20000000-0000-0000-0001-000000000004' and producto_id = '40000000-0000-0000-0000-000000000001') carga;
grant select on antes to authenticated;

select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select lives_ok($sql$select public.anular_venta('64000000-0000-0000-0000-000000000901', 'Venta duplicada de otro día')$sql$,
  'A past-day sale can be cancelled');
reset role;
select is((select cantidad from public.stock_bodega where sucursal_id = '10000000-0000-0000-0000-000000000001' and producto_id = '40000000-0000-0000-0000-000000000001'),
  (select bodega + 4 from antes), 'Past-day cancellation returns the units to bodega');
select is((select cantidad from public.carga_vendedor where vendedor_id = '20000000-0000-0000-0001-000000000004' and producto_id = '40000000-0000-0000-0000-000000000001'),
  (select carga from antes), 'Past-day cancellation leaves the seller load untouched');

-- Same-day cancellation still returns the units to the seller's load.
create temporary table carga_hoy as select cantidad from public.carga_vendedor
  where vendedor_id = '20000000-0000-0000-0001-000000000004' and producto_id = '40000000-0000-0000-0000-000000000001';
grant select on carga_hoy to authenticated;
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select lives_ok($sql$select public.anular_venta((select venta from t), 'Venta registrada dos veces')$sql$, 'Same-day cancellation');
reset role;
select is((select cantidad from public.carga_vendedor where vendedor_id = '20000000-0000-0000-0001-000000000004' and producto_id = '40000000-0000-0000-0000-000000000001'),
  (select cantidad + 2 from carga_hoy), 'Same-day cancellation returns the units to the seller load');

select * from finish();
rollback;
