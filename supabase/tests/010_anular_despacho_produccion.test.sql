begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- HU-13 (#61): anular_despacho / anular_produccion. Seed: branch A admin ...0001-...0001,
-- bodega ...0001-...0002, produccion ...0001-...0003, seller ...0001-...0004; branch B admin ...0002-...0001.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t as select
  '20000000-0000-0000-0001-000000000001'::uuid admin_a,
  '20000000-0000-0000-0001-000000000002'::uuid bodega_a,
  '20000000-0000-0000-0001-000000000004'::uuid seller_a,
  '20000000-0000-0000-0002-000000000001'::uuid admin_b,
  '10000000-0000-0000-0000-000000000001'::uuid suc_a,
  '40000000-0000-0000-0000-000000000001'::uuid prod,
  null::uuid despacho, null::uuid despacho2,
  '63000000-0000-0000-0000-000000000001'::uuid produccion,
  '63000000-0000-0000-0000-000000000002'::uuid produccion_vieja;
grant select, update on t to authenticated;
create temporary table saldos as select
  (select cantidad from public.stock_bodega where sucursal_id = (select suc_a from t) and producto_id = (select prod from t)) bodega,
  (select cantidad from public.carga_vendedor where vendedor_id = (select seller_a from t) and producto_id = (select prod from t)) carga;

-- Dispatch of 5 units, as bodega.
select pg_temp.como((select bodega_a from t));
set local role authenticated;
update t set despacho = (select public.crear_despacho((select suc_a from t), (select seller_a from t), (select bodega_a from t), (select bodega_a from t),
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":5,"precio_unitario":1000}]', '[]'));
select throws_ok($sql$select public.anular_despacho((select despacho from t), 'Despacho duplicado')$sql$, '42501', null, 'Bodega cannot cancel a dispatch');

reset role;
select pg_temp.como((select admin_b from t));
set local role authenticated;
select throws_ok($sql$select public.anular_despacho((select despacho from t), 'Despacho duplicado')$sql$, 'P0002', null, 'Another branch admin cannot cancel it');

reset role;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select throws_ok($sql$select public.anular_despacho((select despacho from t), 'no')$sql$, '22023', null, 'A reason is required');
select lives_ok($sql$select public.anular_despacho((select despacho from t), 'Despacho duplicado')$sql$, 'The branch admin cancels the dispatch');
select throws_ok($sql$select public.anular_despacho((select despacho from t), 'Despacho duplicado')$sql$, '22023', null, 'Cancelling twice is rejected');
reset role;
select is((select cantidad from public.stock_bodega where sucursal_id = (select suc_a from t) and producto_id = (select prod from t)), (select bodega from saldos), 'Bodega stock is restored');
select is((select cantidad from public.carga_vendedor where vendedor_id = (select seller_a from t) and producto_id = (select prod from t)), (select carga from saldos), 'Seller load is restored');
select is((select motivo from public.auditoria where tabla = 'despachos' and registro_id = (select despacho from t) and accion = 'ANULACION'), 'Despacho duplicado', 'The cancellation is audited with its reason');

-- A dispatch whose goods were already sold cannot be cancelled.
update public.carga_vendedor set cantidad = 0 where vendedor_id = (select seller_a from t) and producto_id = (select prod from t);
select pg_temp.como((select bodega_a from t));
set local role authenticated;
update t set despacho2 = (select public.crear_despacho((select suc_a from t), (select seller_a from t), (select bodega_a from t), (select bodega_a from t),
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":3,"precio_unitario":1000}]', '[]'));
reset role;
select pg_temp.como((select seller_a from t));
set local role authenticated;
select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":2,"precio_unitario":1000,"envases_recibidos":0}]'::jsonb, 0, null, null, null, null);
reset role;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select throws_ok($sql$select public.anular_despacho((select despacho2 from t), 'Error de carga')$sql$, '22023',
  'Parte de este despacho ya se vendió o se registró como merma. Anula primero esas ventas o mermas, o registra la devolución de lo que queda.',
  'A dispatch already partly sold is rejected with an explanation');
reset role;
select is((select anulado from public.despachos where id = (select despacho2 from t)), false, 'The rejected dispatch stays active');

-- Production.
insert into public.producciones (id, sucursal_id, producto_id, cantidad, creado_por, creado_en)
values ((select produccion from t), (select suc_a from t), (select prod from t), 4, '20000000-0000-0000-0001-000000000003', now()),
       ((select produccion_vieja from t), (select suc_a from t), (select prod from t), 1, '20000000-0000-0000-0001-000000000003', now() - interval '2 days');
create temporary table antes_prod as select cantidad from public.stock_bodega where sucursal_id = (select suc_a from t) and producto_id = (select prod from t);
select pg_temp.como((select admin_a from t));
set local role authenticated;
select throws_ok($sql$select public.anular_produccion((select produccion_vieja from t), 'Registro equivocado')$sql$, '22023', null, 'Only productions of the day can be cancelled');
select lives_ok($sql$select public.anular_produccion((select produccion from t), 'Registro equivocado')$sql$, 'The admin cancels a production of the day');
reset role;
select is((select cantidad from public.stock_bodega where sucursal_id = (select suc_a from t) and producto_id = (select prod from t)), (select cantidad - 4 from antes_prod), 'Produced units leave bodega stock');
select is((select count(*) from public.auditoria where tabla = 'producciones' and registro_id = (select produccion from t) and accion = 'ANULACION'), 1::bigint, 'The production cancellation is audited');

select * from finish();
rollback;
