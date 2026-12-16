begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- HU-13 (ventas): anular_venta / anular_gasto. Seed: branch A seller ...0001-...0004,
-- branch A admin ...0001-...0001, branch B admin ...0002-...0001.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t as select
  '20000000-0000-0000-0001-000000000004'::uuid seller_a,
  '20000000-0000-0000-0001-000000000001'::uuid admin_a,
  '20000000-0000-0000-0002-000000000001'::uuid admin_b,
  null::uuid venta, (select cantidad from public.carga_vendedor
    where vendedor_id = '20000000-0000-0000-0001-000000000004' and producto_id = '40000000-0000-0000-0000-000000000001') carga_antes;
grant select, update on t to authenticated;

select pg_temp.como((select seller_a from t));
set local role authenticated;
update t set venta = public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":2,"precio_unitario":1000,"envases_recibidos":0}]'::jsonb,
  0, null, null, null, null);
select throws_ok($sql$select public.anular_venta((select venta from t), 'Cliente devolvió todo')$sql$,
  '42501', null, 'A seller cannot cancel a sale');

reset role;
select pg_temp.como((select admin_b from t));
set local role authenticated;
select throws_ok($sql$select public.anular_venta((select venta from t), 'Cliente devolvió todo')$sql$,
  'P0002', null, 'An administrator of another branch cannot cancel the sale');

reset role;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select throws_ok($sql$select public.anular_venta((select venta from t), 'no')$sql$,
  '22023', null, 'A reason is required');
select lives_ok($sql$select public.anular_venta((select venta from t), 'Venta registrada dos veces')$sql$,
  'The branch administrator cancels the sale with a reason');
select throws_ok($sql$select public.anular_venta((select venta from t), 'Venta registrada dos veces')$sql$,
  '22023', null, 'A cancelled sale cannot be cancelled again');
reset role;

select ok((select anulado from public.ventas where id = (select venta from t)), 'The sale is marked cancelled, not deleted');
select results_eq($sql$select cantidad from public.carga_vendedor where vendedor_id = '20000000-0000-0000-0001-000000000004' and producto_id = '40000000-0000-0000-0000-000000000001'$sql$,
  $sql$select carga_antes from t$sql$, 'The sold quantity returns to the seller load');
select results_eq($sql$select accion, motivo, usuario_id from public.auditoria where tabla = 'ventas' and registro_id = (select venta from t) and accion = 'ANULACION'$sql$,
  $sql$values ('ANULACION'::text, 'Venta registrada dos veces'::text, '20000000-0000-0000-0001-000000000001'::uuid)$sql$,
  'The audit keeps actor, reason and the before/after rows');

-- #61: a sale from a previous day can be cancelled (units go to bodega; see 012).
set local session_replication_role = replica;
update public.ventas set anulado = false, creado_en = now() - interval '2 days' where id = (select venta from t);
set local session_replication_role = origin;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select lives_ok($sql$select public.anular_venta((select venta from t), 'Venta registrada dos veces')$sql$,
  'A sale from a previous day can be cancelled');
reset role;

-- Expenses.
set local session_replication_role = replica;
insert into public.gastos_extras(id, sucursal_id, vendedor_id, tipo, monto, motivo, creado_por)
values ('73000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0001-000000000004','combustible',5000,'Bencina ruta norte','20000000-0000-0000-0001-000000000004');
set local session_replication_role = origin;
select pg_temp.como((select seller_a from t));
set local role authenticated;
select throws_ok($sql$select public.anular_gasto('73000000-0000-0000-0000-000000000001', 'Gasto duplicado')$sql$,
  '42501', null, 'A seller cannot cancel an expense');
reset role;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select lives_ok($sql$select public.anular_gasto('73000000-0000-0000-0000-000000000001', 'Gasto duplicado')$sql$,
  'The branch administrator cancels an expense with a reason');
reset role;
select ok((select anulado from public.gastos_extras where id = '73000000-0000-0000-0000-000000000001'), 'The expense is marked cancelled');
select ok(not has_function_privilege('anon', 'public.anular_venta(uuid,text)', 'EXECUTE'), 'anon cannot cancel sales');

select * from finish();
rollback;
