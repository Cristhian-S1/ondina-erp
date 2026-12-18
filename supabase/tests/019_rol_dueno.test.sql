begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #146. Seed: global admin ...0000-...0001, branch A admin ...0001-...0001, branch A seller
-- ...0001-...0004 owns customer 5...0001, branch B seller ...0002-...0004.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, aud, role, email) values
  ('30000000-0000-0000-0000-0000000000d1', 'authenticated', 'authenticated', 'dueno@example.invalid');
insert into public.perfiles (id, sucursal_id, nombres, apellidos, rol)
  values ('30000000-0000-0000-0000-0000000000d1', null, 'Fixture', 'Dueño', 'dueno');

select throws_ok($sql$insert into public.perfiles (id, sucursal_id, nombres, apellidos, rol)
  values ('30000000-0000-0000-0000-0000000000d1', null, 'X', 'Y', 'jefe')$sql$,
  '23514', null, 'Unknown roles are still rejected');

-- Sales in both branches, made by their sellers.
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select lives_ok($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001', 'efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0)$sql$,
  'Branch A seller registers a sale');
reset role;

select pg_temp.como('30000000-0000-0000-0000-0000000000d1');
set local role authenticated;
select ok((select count(*) from public.ventas) >= 1, 'The owner reads sales');
select ok((select count(distinct sucursal_id) from public.perfiles) >= 2, 'The owner reads profiles of every branch');
select ok((select count(*) from public.sucursales) >= 2, 'The owner reads every branch');
select is((select count(*)::int from public.ubicaciones_vendedores), 0, 'The owner does not read seller GPS locations');
select lives_ok($sql$select public.reporte_ventas(current_date - 30, current_date, 'dia')$sql$, 'The owner runs the sales report');
select ok((public.reporte_ventas(current_date - 1, current_date, 'dia')->>'ventas')::int >= 1, 'The report includes branch sales');
select lives_ok($sql$select * from public.clientes_seguimiento()$sql$, 'The owner reads customer follow-up');
select ok((select count(*) from public.clientes_seguimiento()) >= 1, 'Follow-up covers every branch');

-- Read only: writes are refused.
select throws_ok($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001', 'efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0)$sql$,
  'P0001', 'No tienes permisos para registrar ventas.', 'The owner cannot sell');
select throws_ok($sql$select public.guardar_producto(null, 'Producto dueño', 'agua', null, 1000, true)$sql$,
  '42501', null, 'The owner cannot change the catalog');
select throws_ok($sql$select public.configurar_dias_inactividad(10)$sql$, '42501', null, 'The owner cannot change settings');
select throws_ok($sql$select * from public.listar_usuarios()$sql$, '42501', null, 'The owner cannot manage users');
select throws_ok($sql$update public.ventas set anulado = true$sql$, '42501', null, 'The owner cannot update sales directly');
select is((select count(*)::int from public.ventas where anulado), 0, 'No sale was cancelled');
reset role;

-- Only the global administration creates owners, and without a branch.
select pg_temp.como('20000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($sql$select public.preparar_alta_usuario('Ana', 'Dueña', null, null, 'dueno', null)$sql$,
  'The global admin can create an owner without a branch');
select throws_ok($sql$select public.preparar_alta_usuario('Ana', 'Dueña', null, null, 'dueno', '10000000-0000-0000-0000-000000000001')$sql$,
  '22023', null, 'An owner cannot be tied to a branch');
reset role;
select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
select throws_ok($sql$select public.preparar_alta_usuario('Ana', 'Dueña', null, null, 'dueno', '10000000-0000-0000-0000-000000000001')$sql$,
  '42501', null, 'A branch admin cannot create owners');
reset role;

select * from finish();
rollback;
