begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- #54. Anonymous visitors cannot report or read; signed-in users report sanitised events only.
set local role anon;
select throws_ok($$select public.registrar_error_frontend('a0000000-0000-4000-8000-000000000009', '1', 'production', 'render', 'Error')$$, '42501', null, 'Anonymous visitors cannot report');
select throws_ok($$select count(*) from public.errores_frontend$$, '42501', null, 'Anonymous users cannot read events');
select throws_ok($$select public.errores_frontend_recientes(30)$$, '42501', null, 'Anonymous users cannot read the count');
reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0001-000000000004', true);
set local role authenticated;
select lives_ok($$select public.registrar_error_frontend('a0000000-0000-4000-8000-000000000001', '1.4.0+abc', 'production', 'render', 'TypeError')$$,
  'A signed-in render error is accepted');
select lives_ok($$select public.registrar_error_frontend('a0000000-0000-4000-8000-000000000001', '1.4.0+abc', 'production', 'render', 'TypeError')$$,
  'A repeated operation id is ignored');
select throws_ok($$select public.registrar_error_frontend('a0000000-0000-4000-8000-000000000002', 'v1 <script>', 'production', 'render', 'TypeError')$$,
  '22023', null, 'Free text in the version is rejected');
select throws_ok($$select public.registrar_error_frontend('a0000000-0000-4000-8000-000000000003', '1', 'production', 'render', 'RUT 12.345.678-5')$$,
  '22023', null, 'Only known error classes are stored');
select throws_ok($$select count(*) from public.errores_frontend$$, '42501', null, 'Signed-in users cannot read events');
select is(public.errores_frontend_recientes(30), 1, 'The health check reads only the recent count');
reset role;

select is((select count(*)::int from public.errores_frontend), 1, 'One event stored once');
-- Flood cap.
insert into public.errores_frontend (operacion_id, version, entorno, operacion, tipo)
  select gen_random_uuid(), '1', 'production', 'mutacion', 'Error' from generate_series(1, 119);
select public.registrar_error_frontend(gen_random_uuid(), '1', 'production', 'mutacion', 'Error');
select is((select count(*)::int from public.errores_frontend), 120, 'Events past 120 per minute are dropped');
select ok((select command like '%14 days%' from cron.job where jobname = 'retencion-errores-frontend'), 'Events are kept 14 days');

select * from finish();
rollback;
