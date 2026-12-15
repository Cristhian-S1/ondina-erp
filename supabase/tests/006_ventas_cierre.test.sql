begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Fixture ids (seed.sql): branch A seller ...0001-...0004, branch B seller ...0002-...0004,
-- branch A admin ...0001-...0001, branch B admin ...0002-...0001; product 1 is a returnable bidón.
create temporary table ids as select
  '10000000-0000-0000-0000-000000000001'::uuid suc_a,
  '20000000-0000-0000-0001-000000000004'::uuid seller_a,
  '20000000-0000-0000-0002-000000000004'::uuid seller_b,
  '20000000-0000-0000-0001-000000000001'::uuid admin_a,
  '20000000-0000-0000-0002-000000000001'::uuid admin_b,
  '71000000-0000-0000-0000-000000000001'::uuid gasto_1,
  '71000000-0000-0000-0000-000000000002'::uuid gasto_2;
grant select on ids to authenticated, anon;

create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- HU-05 / HU-06 ------------------------------------------------------------
select pg_temp.como((select seller_a from ids));
set local role authenticated;
select lives_ok($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":3,"precio_unitario":1000,"envases_recibidos":2}]'::jsonb,
  0, null, null, 'boleta', ' 1234 ')$sql$, 'Seller registers a sale with an external boleta folio and received containers');
reset role;
select results_eq($sql$select tipo_documento, folio_documento from public.ventas where folio_documento = '1234'$sql$,
  $sql$values ('boleta'::text, '1234'::text)$sql$, 'The trimmed folio and type are stored on the sale');
select results_eq($sql$select cantidad from public.stock_envases where sucursal_id = '10000000-0000-0000-0000-000000000001' and tipo_empaque_id = '30000000-0000-0000-0000-000000000001'$sql$,
  $sql$values (100)$sql$, 'Containers received in a sale do not credit plant stock');
select results_eq($sql$select cantidad from public.v_bidones_vacios_vendedor where vendedor_id = '20000000-0000-0000-0001-000000000004' and tipo_empaque_id = '30000000-0000-0000-0000-000000000001'$sql$,
  $sql$values (2::bigint)$sql$, 'The seller container view counts the received containers');

-- Bodega receives 1 empty bidón from seller A; the seller (not a superuser) sees the net balance.
select pg_temp.como('20000000-0000-0000-0001-000000000002');
insert into public.despachos(id,sucursal_id,vendedor_id,despachador_id,creado_por)
values ('61000000-0000-0000-0000-000000000071','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0001-000000000004','20000000-0000-0000-0001-000000000002','20000000-0000-0000-0001-000000000002');
insert into public.devoluciones_envases(despacho_id,tipo_empaque_id,cantidad,creado_por,estado)
values ('61000000-0000-0000-0000-000000000071','30000000-0000-0000-0000-000000000001',1,'20000000-0000-0000-0001-000000000002','bueno');
select pg_temp.como((select seller_a from ids));
set local role authenticated;
select results_eq($sql$select cantidad from public.mis_bidones_vacios() where tipo_empaque_id = '30000000-0000-0000-0000-000000000001'$sql$,
  $sql$values (1::bigint)$sql$, 'The seller reads their own net: received in sales minus returned to bodega');
select results_eq($sql$select count(*)::int from public.devoluciones_envases$sql$, $sql$values (0)$sql$, 'The seller still cannot read container returns directly');
reset role;
select pg_temp.como((select seller_b from ids));
set local role authenticated;
select results_eq($sql$select count(*)::int from public.mis_bidones_vacios()$sql$, $sql$values (0)$sql$, 'Another seller does not see that balance');
reset role;
select pg_temp.como((select seller_a from ids));

set local role authenticated;
select throws_like($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0, null, null, 'boleta', '1234')$sql$,
  '%ya está registrado%', 'A folio cannot be reused for the same document type');
select throws_like($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0, null, null, null, '55')$sql$,
  '%boleta o factura%', 'A folio requires a document type');
select throws_like($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0, null, null, 'factura', '12-A')$sql$,
  '%solo números%', 'A folio must be numeric');
select throws_like($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0, null, null, 'guia', '9')$sql$,
  '%Tipo de documento inválido%', 'Only boleta or factura are accepted');
select lives_ok($sql$select public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":1000}]'::jsonb, 0, null, null, 'factura', '1234')$sql$,
  'The same number is allowed for a different document type');
reset role;
select ok(not has_function_privilege('anon', 'public.registrar_venta(uuid,text,jsonb,numeric,text,uuid,text,text)', 'EXECUTE'), 'anon cannot execute registrar_venta');
select ok(not has_function_privilege('anon', 'public.mis_bidones_vacios(date)', 'EXECUTE'), 'anon cannot execute mis_bidones_vacios');

-- HU-07 storage ------------------------------------------------------------
select pg_temp.como((select seller_a from ids));
set local role authenticated;
select lives_ok($sql$insert into storage.objects(bucket_id, name) values ('comprobantes-gastos',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000001.jpg')$sql$,
  'Seller uploads a receipt into their own folder');
select throws_ok($sql$insert into storage.objects(bucket_id, name) values ('comprobantes-gastos',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000014/71000000-0000-0000-0000-000000000009.jpg')$sql$,
  '42501', null, 'Seller cannot upload into another seller folder');
select throws_ok($sql$insert into storage.objects(bucket_id, name) values ('comprobantes-gastos',
  '10000000-0000-0000-0000-000000000002/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000009.jpg')$sql$,
  '42501', null, 'Seller cannot upload into another sucursal folder');
select throws_ok($sql$insert into storage.objects(bucket_id, name) values ('comprobantes-gastos',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000009.png')$sql$,
  '42501', null, 'Only the {gasto_id}.jpg name is accepted');
update storage.objects set name = name || '.x' where bucket_id = 'comprobantes-gastos';
reset role;
select results_eq($sql$select count(*)::int from storage.objects where bucket_id = 'comprobantes-gastos' and name like '%71000000-0000-0000-0000-000000000001.jpg'$sql$,
  $sql$values (1)$sql$, 'Seller cannot rename a stored receipt');

select pg_temp.como((select seller_b from ids));
set local role authenticated;
select results_eq($sql$select count(*)::int from storage.objects where bucket_id = 'comprobantes-gastos'$sql$, $sql$values (0)$sql$, 'Another sucursal seller cannot read the receipt');
reset role;
select pg_temp.como((select admin_b from ids));
set local role authenticated;
select results_eq($sql$select count(*)::int from storage.objects where bucket_id = 'comprobantes-gastos'$sql$, $sql$values (0)$sql$, 'Another sucursal administrator cannot read the receipt');
reset role;
select pg_temp.como((select admin_a from ids));
set local role authenticated;
select results_eq($sql$select count(*)::int from storage.objects where bucket_id = 'comprobantes-gastos'$sql$, $sql$values (1)$sql$, 'The sucursal administrator can read the receipt');
reset role;
set local role anon;
select results_eq($sql$select count(*)::int from storage.objects where bucket_id = 'comprobantes-gastos'$sql$, $sql$values (0)$sql$, 'anon cannot read receipts');
reset role;
select ok(not (select public from storage.buckets where id = 'comprobantes-gastos'), 'The receipts bucket is private');

-- HU-07 expense row --------------------------------------------------------
select pg_temp.como((select seller_a from ids));
set local role authenticated;
select lives_ok($sql$insert into public.gastos_extras(id,sucursal_id,vendedor_id,tipo,monto,motivo,creado_por,comprobante_url)
  values ('71000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0001-000000000004','combustible',5000,'Bencina','20000000-0000-0000-0001-000000000004',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000001.jpg')$sql$,
  'Seller registers an expense linked to the uploaded receipt');
select throws_like($sql$insert into public.gastos_extras(id,sucursal_id,vendedor_id,tipo,monto,motivo,creado_por,comprobante_url)
  values ('71000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0001-000000000004','otra',100,'x','20000000-0000-0000-0001-000000000004',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000001.jpg')$sql$,
  '%no corresponde%', 'An expense cannot point at another expense receipt');
select throws_like($sql$insert into public.gastos_extras(id,sucursal_id,vendedor_id,tipo,monto,motivo,creado_por,comprobante_url)
  values ('71000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0001-000000000004','otra',100,'x','20000000-0000-0000-0001-000000000004',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000002.jpg')$sql$,
  '%no se ha subido%', 'An expense cannot reference a receipt that was not uploaded');
select throws_like($sql$insert into public.gastos_extras(sucursal_id,vendedor_id,tipo,monto,motivo,creado_por)
  values ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0001-000000000004','otra',100,'Sin comprobante','20000000-0000-0000-0001-000000000004')$sql$,
  '%foto del comprobante%', 'An expense without a receipt is rejected');
reset role;

-- Audit follow-ups: daily receipt cap (#20) and orphan listing (#21) ----------
reset role;
insert into storage.objects(bucket_id, name)
  select 'comprobantes-gastos', format('10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/%s.jpg', gen_random_uuid())
  from generate_series(1, 30);
select pg_temp.como((select seller_a from ids));
set local role authenticated;
select throws_ok($sql$insert into storage.objects(bucket_id, name) values ('comprobantes-gastos',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/71000000-0000-0000-0000-000000000031.jpg')$sql$,
  '42501', null, 'A seller cannot upload more than 30 receipts in one day');
reset role;
insert into storage.objects(bucket_id, name, created_at) values ('comprobantes-gastos',
  '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0001-000000000004/72000000-0000-0000-0000-000000000001.jpg', now() - interval '2 days');
select ok(exists(select 1 from public.comprobantes_huerfanos(24) where name like '%72000000-0000-0000-0000-000000000001.jpg'),
  'An old receipt with no expense is listed as an orphan');
select ok(not exists(select 1 from public.comprobantes_huerfanos(24) h join public.gastos_extras g on g.comprobante_url = h.name),
  'A receipt linked to an expense is never listed as an orphan');
select ok(not has_function_privilege('authenticated', 'public.comprobantes_huerfanos(integer)', 'EXECUTE'), 'Only the service role lists orphans');
select ok(exists(select 1 from cron.job where jobname = 'retencion-ubicaciones-vendedores'), 'GPS retention job is scheduled');

select * from finish();
rollback;
