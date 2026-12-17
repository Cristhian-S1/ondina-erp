begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #141. Seed: branch A admin ...0001-...0001, branch A seller ...0001-...0004 owns customer
-- 5...0001; branch B seller ...0002-...0004 and admin ...0002-...0001.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
-- A second seller in branch A to receive reassigned customers.
insert into auth.users (id, aud, role, email) values
  ('30000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated', 'vendedor2a@example.invalid');
insert into public.perfiles (id, sucursal_id, nombres, apellidos, rol)
  values ('30000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-000000000001', 'Segundo', 'Vendedor', 'vendedor');

-- The route seller completes the record.
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select lives_ok($sql$select public.actualizar_cliente('50000000-0000-0000-0000-000000000001', 'Almacén Rosa', 'Av. Siempre Viva 742',
  '+56 9 1234 5678', '12', 'minorista', '12.345.678-k', 'Almacén Rosa', 'Rosa Díaz', -18.478300, -70.312600,
  array['lun','jue'], 4)$sql$, 'The route seller completes the customer record');
select results_eq($sql$select rut, nombre_dueno, dias_visita, bidones_en_cliente, latitud from public.clientes
  where id = '50000000-0000-0000-0000-000000000001'$sql$,
  $sql$values ('12345678-K'::text, 'Rosa Díaz'::text, array['lun','jue']::text[], 4, -18.478300::numeric)$sql$,
  'RUT is normalised and the record fields are stored');
select throws_ok($sql$select public.actualizar_cliente('50000000-0000-0000-0000-000000000001', 'Almacén Rosa', 'Av. 1',
  null, null, 'minorista', '12345', null, null, null, null, '{}', 0)$sql$, '22023', null, 'An invalid RUT is rejected');
select throws_ok($sql$select public.actualizar_cliente('50000000-0000-0000-0000-000000000001', 'Almacén Rosa', 'Av. 1',
  null, null, 'minorista', null, null, null, -18.4, null, '{}', 0)$sql$, '22023', null, 'Half a location is rejected');
select throws_ok($sql$select public.actualizar_cliente('50000000-0000-0000-0000-000000000001', 'Almacén Rosa', 'Av. 1',
  null, null, 'minorista', null, null, null, null, null, array['feriado'], 0)$sql$, '22023', null, 'Unknown visit days are rejected');
select lives_ok($sql$select public.registrar_comodato('50000000-0000-0000-0000-000000000001', 'Dispensador frío/calor', 1)$sql$,
  'The seller records a loaned dispenser');
select is((select count(*)::int from public.comodatos), 1, 'The seller sees the loan');
select throws_ok($sql$insert into public.comodatos (cliente_id, sucursal_id, descripcion, cantidad, entregado_por)
  values ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'X y', 1, '20000000-0000-0000-0001-000000000004')$sql$,
  '42501', null, 'Loans are only written through the RPC');
select throws_ok($sql$select public.retirar_comodato((select id from public.comodatos limit 1), 'Cliente cerró')$sql$,
  '42501', null, 'A seller cannot record the withdrawal');
select throws_ok($sql$select public.reasignar_clientes(array['50000000-0000-0000-0000-000000000001'::uuid],
  array['30000000-0000-0000-0000-0000000000e1'::uuid])$sql$, '42501', null, 'A seller cannot reassign customers');
select throws_ok($sql$select public.importar_clientes('20000000-0000-0000-0001-000000000004', '[{"nombre":"A","direccion":"B"}]')$sql$,
  '42501', null, 'A seller cannot import customers');
reset role;

-- Another branch sees nothing and cannot touch the record.
select pg_temp.como('20000000-0000-0000-0002-000000000004');
set local role authenticated;
select is((select count(*)::int from public.comodatos), 0, 'Another branch seller does not see the loan');
select throws_ok($sql$select public.actualizar_cliente('50000000-0000-0000-0000-000000000001', 'X', 'Y',
  null, null, 'minorista', null, null, null, null, null, '{}', 0)$sql$, '42501', null, 'Another route seller cannot edit the record');
reset role;

-- Branch A administration: withdrawal, reassignment and initial load.
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select lives_ok($sql$select public.retirar_comodato((select id from public.comodatos limit 1), 'Cliente cerró el local')$sql$,
  'The branch admin records the withdrawal');
select throws_ok($sql$select public.retirar_comodato((select id from public.comodatos limit 1), 'Otra vez')$sql$,
  'P0002', null, 'A loan is withdrawn only once');
select throws_ok($sql$select public.reasignar_clientes(array['50000000-0000-0000-0000-000000000001'::uuid],
  array['20000000-0000-0000-0002-000000000004'::uuid])$sql$, '22023', null, 'The destination seller must work in the customer branch');
select is(public.reasignar_clientes(array['50000000-0000-0000-0000-000000000001'::uuid],
  array['30000000-0000-0000-0000-0000000000e1'::uuid]), 1, 'The branch admin reassigns the customer');
select is((select vendedor_id from public.clientes where id = '50000000-0000-0000-0000-000000000001'),
  '30000000-0000-0000-0000-0000000000e1'::uuid, 'The customer now belongs to the new seller');
select is(public.importar_clientes('20000000-0000-0000-0001-000000000004',
  '[{"nombre":"Kiosco Uno","direccion":"Calle 1","rut":"11.111.111-1","bidones":"2"},{"nombre":"Kiosco Dos","direccion":"Calle 2"}]'),
  2, 'The branch admin imports the paper portfolio');
select throws_ok($sql$select public.importar_clientes('20000000-0000-0000-0001-000000000004', '[{"nombre":"Kiosco Tres","direccion":"Calle 3","rut":"11111111-1"}]')$sql$,
  '23505', 'Fila 1: ya hay un cliente con ese RUT en la sucursal.', 'A repeated RUT is rejected with its row');
select throws_ok($sql$select public.importar_clientes('20000000-0000-0000-0001-000000000004', '[{"nombre":"Ok","direccion":"Ok"},{"nombre":"","direccion":"Calle"}]')$sql$,
  '22023', 'Fila 2: revisa nombre, dirección, tipo, RUT y bidones.', 'A bad row names its number');
select is((select count(*)::int from public.clientes where nombre = 'Ok'), 0, 'A failed import inserts nothing');
select throws_ok($sql$select public.importar_clientes('20000000-0000-0000-0002-000000000004', '[{"nombre":"A","direccion":"B"}]')$sql$,
  '42501', null, 'A branch admin cannot import into another branch');
-- Spread a leaving seller's portfolio over two sellers.
select is(public.reasignar_clientes(
  (select array_agg(id) from public.clientes where vendedor_id = '20000000-0000-0000-0001-000000000004'),
  array['30000000-0000-0000-0000-0000000000e1'::uuid, '20000000-0000-0000-0001-000000000004'::uuid]), 2,
  'A portfolio is spread across the destination sellers');
reset role;

select ok(exists (select 1 from public.auditoria where tabla = 'clientes' and accion = 'UPDATE'
  and registro_id = '50000000-0000-0000-0000-000000000001'), 'Record changes are audited');
select ok(exists (select 1 from public.auditoria where tabla = 'comodatos' and accion = 'UPDATE'), 'Loan withdrawals are audited');

select * from finish();
rollback;
