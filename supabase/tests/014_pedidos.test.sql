begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #143. Seed: branch A admin ...0001-...0001 and seller ...0001-...0004 (owns customer 5...0001);
-- branch B admin ...0002-...0001 and seller ...0002-...0004.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t (pedido uuid, pedido2 uuid);
insert into t values (null, null);
grant select, update on t to authenticated;

-- The branch administrator records a phone order; it goes to the customer's seller.
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
update t set pedido = public.registrar_pedido('50000000-0000-0000-0000-000000000001', 'telefono', '3 bidones 20 L para mañana');
select is((select vendedor_id from public.pedidos where id = (select pedido from t)), '20000000-0000-0000-0001-000000000004'::uuid,
  'The order is assigned to the customer''s seller by default');
select throws_ok($sql$select public.registrar_pedido('50000000-0000-0000-0000-000000000001', 'telefono', 'Pedido', '20000000-0000-0000-0002-000000000004')$sql$,
  '22023', null, 'An order cannot be assigned to a seller of another branch');
select throws_ok($sql$select public.registrar_pedido('50000000-0000-0000-0000-000000000001', 'fax', 'Pedido')$sql$,
  '22023', null, 'An unknown channel is rejected');
select throws_ok($sql$insert into public.pedidos (sucursal_id, cliente_id, vendedor_id, canal, detalle, creado_por)
  values ('10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0001-000000000004', 'telefono', 'Directo', '20000000-0000-0000-0001-000000000001')$sql$,
  '42501', null, 'Orders are only written through the RPC');

reset role;
select pg_temp.como('20000000-0000-0000-0002-000000000001');
set local role authenticated;
select throws_ok($sql$select public.registrar_pedido('50000000-0000-0000-0000-000000000001', 'telefono', 'Pedido ajeno')$sql$,
  'P0002', null, 'Another branch administrator cannot record orders for this customer');
select is((select count(*)::int from public.pedidos), 0, 'Another branch administrator does not see the order');

reset role;
select pg_temp.como('20000000-0000-0000-0002-000000000004');
set local role authenticated;
select is((select count(*)::int from public.pedidos), 0, 'A seller of another branch does not see the order');
select throws_ok($sql$select public.cerrar_pedido((select pedido from t), true)$sql$,
  'P0002', null, 'A seller who is not assigned cannot close the order');

-- The assigned seller sees, records and closes their orders.
reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select is((select count(*)::int from public.pedidos), 1, 'The assigned seller sees the order');
update t set pedido2 = public.registrar_pedido('50000000-0000-0000-0000-000000000001', 'whatsapp', '2 hielos 3 kg');
select throws_ok($sql$select public.cerrar_pedido((select pedido2 from t), false, 'no')$sql$,
  '22023', null, 'Cancelling needs a reason');
select lives_ok($sql$select public.cerrar_pedido((select pedido2 from t), false, 'El cliente ya compró')$sql$, 'The seller cancels with a reason');
select lives_ok($sql$select public.cerrar_pedido((select pedido from t), true)$sql$, 'The seller marks the order delivered');
select throws_ok($sql$select public.cerrar_pedido((select pedido from t), true)$sql$,
  '22023', null, 'A closed order cannot be closed again');
select is((select estado from public.pedidos where id = (select pedido from t)), 'entregado', 'The order is delivered');

select * from finish();
rollback;
