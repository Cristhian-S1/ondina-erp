-- Security audit follow-ups (#19, #20, #21): GPS retention, a daily receipt upload cap and
-- orphan receipt cleanup. Business decisions (2026-12-15): keep GPS 90 days, 30 photos a day.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- #19: seller GPS pings older than 90 days are deleted every night (03:30 Chile ~ 06:30 UTC).
select cron.schedule(
  'retencion-ubicaciones-vendedores',
  '30 6 * * *',
  $$delete from public.ubicaciones_vendedores where registrado_en < now() - interval '90 days'$$
);

-- #20: receipt photos a seller uploaded today (Chile calendar day), counted by folder so
-- photos left without an expense also count.
create or replace function private.comprobantes_subidos_hoy()
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select count(*)::integer
  from storage.objects o
  where o.bucket_id = 'comprobantes-gastos'
    and (storage.foldername(o.name))[2] = (select auth.uid())::text
    and o.created_at >= (date_trunc('day', now() at time zone 'America/Santiago') at time zone 'America/Santiago');
$$;
revoke execute on function private.comprobantes_subidos_hoy() from public, anon;
grant execute on function private.comprobantes_subidos_hoy() to authenticated;

alter policy comprobantes_gastos_insert_b7 on storage.objects
with check (
  bucket_id = 'comprobantes-gastos'
  and (select private.es_rol('vendedor'))
  and (storage.foldername(name))[1] = (select private.mi_sucursal())::text
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  and (select private.comprobantes_subidos_hoy()) < 30
);

-- #21: receipts older than p_horas with no expense pointing at them. Only the cleanup
-- Edge Function (service role) calls this; Storage rows cannot be deleted with SQL.
create or replace function public.comprobantes_huerfanos(p_horas integer default 24)
returns table (name text)
language sql
stable
security definer
set search_path to ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'comprobantes-gastos'
    and o.created_at < now() - make_interval(hours => greatest(p_horas, 1))
    and not exists (select 1 from public.gastos_extras g where g.comprobante_url = o.name)
  order by o.created_at
  limit 1000;
$$;
revoke execute on function public.comprobantes_huerfanos(integer) from public, anon, authenticated;
grant execute on function public.comprobantes_huerfanos(integer) to service_role;

-- Nightly call to the cleanup function. project_url and cron_secret live in Vault, set per
-- project outside migrations; while they are missing the call fails and nothing is deleted.
select cron.schedule(
  'limpiar-comprobantes-huerfanos',
  '45 6 * * *',
  $$select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
             || '/functions/v1/limpiar-comprobantes-huerfanos',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    )$$
);
