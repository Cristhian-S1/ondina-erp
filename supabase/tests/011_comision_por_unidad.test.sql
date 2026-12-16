begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #138: fixed commission per unit and per product. Seed: global admin ...0000-...0001,
-- branch A seller ...0001-...0004; products ...0001 (Bidón POL) and ...0003 (Bidón 10L) are agua.
create or replace function pg_temp.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

select pg_temp.como('20000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($sql$select public.nueva_regla_comision('agua', null, 40)$sql$, 'Type rule: $40 per unit of agua');
select lives_ok($sql$select public.nueva_regla_comision('agua', null, 100, '40000000-0000-0000-0000-000000000001')$sql$,
  'Product rule: $100 per unit of Bidón POL');
select throws_ok($sql$select public.nueva_regla_comision('hielo', null, 40, '40000000-0000-0000-0000-000000000001')$sql$,
  '22023', null, 'A product rule must match the product type');
select lives_ok($sql$select public.nueva_regla_comision('agua', null, 120, '40000000-0000-0000-0000-000000000001')$sql$,
  'A new product rule closes the previous one for that product');
select is((select count(*)::int from public.reglas_comision where producto_id is not null and vigente_hasta is null), 1,
  'Only one open rule per product');
select is((select monto_fijo from public.reglas_comision where tipo_producto = 'agua' and producto_id is null and vigente_hasta is null), 40::numeric,
  'The product rule leaves the type rule open');

-- Rules start at clock_timestamp(); move them a day back so this transaction's sale (now()) falls inside.
-- Closed rules first so the exclusion constraint never sees a transient overlap.
reset role;
update public.reglas_comision set vigente_desde = vigente_desde - interval '1 day', vigente_hasta = vigente_hasta - interval '1 day' where vigente_hasta is not null;
update public.reglas_comision set vigente_desde = vigente_desde - interval '1 day' where vigente_hasta is null;
select pg_temp.como('20000000-0000-0000-0001-000000000004');
set local role authenticated;
select public.registrar_venta('50000000-0000-0000-0000-000000000001', 'efectivo',
  '[{"producto_id":"40000000-0000-0000-0000-000000000001","cantidad":3,"precio_unitario":1000,"envases_recibidos":0},
    {"producto_id":"40000000-0000-0000-0000-000000000003","cantidad":2,"precio_unitario":1000,"envases_recibidos":0}]'::jsonb,
  0, null, null, null, null);

select is((select comision from public.v_comision_vendedor where tipo = 'agua' and monto_fijo = 120), 360::numeric,
  'Product rule pays $120 x 3 units');
select is((select comision from public.v_comision_vendedor where tipo = 'agua' and monto_fijo = 40), 80::numeric,
  'Other agua products fall back to the type rule: $40 x 2 units');
select is((select sum(unidades)::int from public.v_comision_vendedor where tipo = 'agua'), 5, 'unidades counts units, not sales');

select * from finish();
rollback;
