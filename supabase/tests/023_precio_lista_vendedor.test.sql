begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #150. Seed: branch A admin ...0001-...0001, branch A seller ...0001-...0004,
-- branch A customer 5...0001, product 4...0001 (list price 1000).
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create temporary table t (venta uuid);
insert into t values (null);
grant select, update on t to authenticated;
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
update t set venta = public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":400,"envases_recibidos":0}]'::jsonb,
  0, null, null, null, null);
reset role;
select is((select precio_unitario from public.venta_detalles where venta_id = (select venta from t)), 1000::numeric,
  'A seller price below the list is replaced by the list price');
select is((select total from public.ventas where id = (select venta from t)), 1000::numeric,
  'The sale total uses the list price');

select pg_temp.como('20000000-0000-0000-0001-000000000001');
set local role authenticated;
update t set venta = public.registrar_venta('50000000-0000-0000-0000-000000000001','efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":1,"precio_unitario":400,"envases_recibidos":0}]'::jsonb,
  0, null, null, null, null);
reset role;
select is((select precio_unitario from public.venta_detalles where venta_id = (select venta from t)), 400::numeric,
  'An administrator keeps the price sent');

select * from finish();
rollback;
