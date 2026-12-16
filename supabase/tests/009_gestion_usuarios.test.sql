begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- HU-10 / #126. Seed: global admin ...0000-...0001, branch A admin ...0001-...0001,
-- branch A bodega ...0001-...0002, branch A seller ...0001-...0004, branch B seller ...0002-...0004.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t as select
  '20000000-0000-0000-0000-000000000001'::uuid admin_global,
  '20000000-0000-0000-0001-000000000001'::uuid admin_a,
  '20000000-0000-0000-0001-000000000002'::uuid bodega_a,
  '20000000-0000-0000-0001-000000000004'::uuid seller_a,
  '20000000-0000-0000-0002-000000000004'::uuid seller_b,
  '10000000-0000-0000-0000-000000000001'::uuid suc_a,
  '10000000-0000-0000-0000-000000000002'::uuid suc_b,
  '30000000-0000-0000-0000-0000000000a1'::uuid nuevo,
  '30000000-0000-0000-0000-0000000000a2'::uuid viejo;
grant select on t to authenticated;

-- Fresh Auth accounts as the Edge Function would leave them, plus an old one without profile.
insert into auth.users (id, aud, role, email, created_at, updated_at) values
  ((select nuevo from t), 'authenticated', 'authenticated', 'nuevo@example.invalid', now(), now()),
  ((select viejo from t), 'authenticated', 'authenticated', 'viejo@example.invalid', now() - interval '1 day', now());

-- Operational roles cannot use any of it.
select pg_temp.como((select seller_a from t));
set local role authenticated;
select throws_ok($sql$select * from public.listar_usuarios()$sql$, '42501', null, 'A seller cannot list users');
select throws_ok($sql$select public.preparar_alta_usuario('A','B',null,null,'vendedor',(select suc_a from t))$sql$, '42501', null, 'A seller cannot create users');
select throws_ok($sql$select public.cambiar_estado_usuario((select bodega_a from t), false)$sql$, '42501', null, 'A seller cannot deactivate users');

-- Branch administrator: own branch, non-administrator roles only.
reset role;
select pg_temp.como((select admin_a from t));
set local role authenticated;
select is((select count(*) from public.listar_usuarios() where sucursal_id is distinct from (select suc_a from t) or rol = 'administrador'), 0::bigint,
  'A branch admin lists only non-admin users of their branch');
select is((select email from public.listar_usuarios() where id = (select seller_a from t)), 'fixture-20000000-0000-0000-0001-000000000004@example.invalid', 'The list shows the login email');
select throws_ok($sql$select public.preparar_alta_usuario('A','B',null,null,'vendedor',(select suc_b from t))$sql$, '42501', null, 'A branch admin cannot create users in another branch');
select throws_ok($sql$select public.preparar_alta_usuario('A','B',null,null,'administrador',(select suc_a from t))$sql$, '42501', null, 'A branch admin cannot create administrators');
select throws_ok($sql$select public.preparar_alta_usuario(' ','B',null,null,'vendedor',(select suc_a from t))$sql$, '22023', null, 'Names are required');
select lives_ok($sql$select public.preparar_alta_usuario('Ana','Rojas',null,null,'vendedor',(select suc_a from t))$sql$, 'Valid data passes the pre-check');
select throws_ok($sql$select public.registrar_perfil_usuario((select viejo from t),'Ana','Rojas',null,null,'vendedor',(select suc_a from t))$sql$, '22023', null, 'An old Auth account cannot be claimed');
select is(public.registrar_perfil_usuario((select nuevo from t),' Ana ','Rojas','','+56 9 1111 2222','vendedor',(select suc_a from t)), (select nuevo from t), 'A fresh account gets its profile');
select throws_ok($sql$select public.registrar_perfil_usuario((select nuevo from t),'Ana','Rojas',null,null,'vendedor',(select suc_a from t))$sql$, '22023', null, 'Registering twice is rejected');
select throws_ok($sql$select public.actualizar_usuario((select seller_b from t),'X','Y',null,null,'vendedor',(select suc_b from t))$sql$, '42501', null, 'A branch admin cannot edit another branch');
select throws_ok($sql$select public.actualizar_usuario((select nuevo from t),'Ana','Rojas',null,null,'administrador',(select suc_a from t))$sql$, '42501', null, 'A branch admin cannot promote to administrator');
select lives_ok($sql$select public.actualizar_usuario((select nuevo from t),'Ana María','Rojas',null,null,'bodega',(select suc_a from t))$sql$, 'A branch admin edits a user of their branch');
select throws_ok($sql$select public.cambiar_estado_usuario((select admin_a from t), false)$sql$, '42501', null, 'A branch admin cannot deactivate administrators, themselves included');
select lives_ok($sql$select public.cambiar_estado_usuario((select nuevo from t), false)$sql$, 'A branch admin deactivates a user');
select lives_ok($sql$select public.autorizar_cambio_password((select seller_a from t))$sql$, 'A branch admin may reset a seller password');

-- The deactivated user loses data access immediately, even with a valid JWT.
reset role;
select pg_temp.como((select nuevo from t));
set local role authenticated;
select is((select count(*) from public.perfiles), 0::bigint, 'A deactivated user reads nothing, not even their own profile');
select is((select count(*) from public.stock_bodega), 0::bigint, 'A deactivated user reads no stock');

-- Global administrator.
reset role;
select pg_temp.como((select admin_global from t));
set local role authenticated;
select lives_ok($sql$select public.preparar_alta_usuario('Admin','Arica',null,null,'administrador',(select suc_a from t))$sql$, 'The global admin can create branch administrators');
select throws_ok($sql$select public.actualizar_usuario((select admin_global from t),'Fixture Global','Administrador',null,null,'administrador',(select suc_a from t))$sql$, '22023', null, 'Nobody changes their own branch or role');
select throws_ok($sql$select public.cambiar_estado_usuario((select admin_global from t), false)$sql$, '22023', null, 'Nobody deactivates themselves');
select throws_ok($sql$select public.actualizar_usuario((select seller_a from t),'Vendedor','A',null,null,'vendedor',(select suc_b from t))$sql$, '22023', null,
  'Moving a seller with records to another branch is rejected with a clear message');
select lives_ok($sql$select public.cambiar_estado_usuario((select nuevo from t), true)$sql$, 'The global admin reactivates a user');

reset role;
select is((select count(*) from public.auditoria where tabla = 'perfiles' and registro_id = (select nuevo from t)), 4::bigint,
  'Profile creation, edit, deactivation and reactivation are audited');
select is((select count(*) from public.auditoria where tabla = 'perfiles' and registro_id = (select seller_a from t) and motivo like 'Contraseña%'), 1::bigint,
  'Password resets are audited');

reset role;
select * from finish();
rollback;
