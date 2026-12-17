-- #54: central sink for the already-sanitised frontend error events (lib/observabilidad.ts).
-- Only the allow-listed metadata is stored: no user, sucursal, message, stack or URL.
create table public.errores_frontend (
  id bigint generated always as identity primary key,
  operacion_id uuid not null unique,
  version text not null check (version ~ '^[0-9A-Za-z._+-]{1,40}$'),
  entorno text not null check (entorno ~ '^[a-z]{1,20}$'),
  operacion text not null check (operacion in ('render', 'mutacion', 'desconocida')),
  tipo text not null check (tipo in ('Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'URIError', 'EvalError', 'UnknownError')),
  creado_en timestamptz not null default now()
);
create index errores_frontend_creado_idx on public.errores_frontend (creado_en);
alter table public.errores_frontend enable row level security;
-- No policies or table grants: written by the RPC, read with the dashboard/SQL by UUID.
revoke all on public.errores_frontend from anon, authenticated;

-- Signed-in users only (anon executes no function; login-page errors stay in the console). Invalid
-- events are rejected; a
-- global cap of 120 events per minute drops floods silently so a loop cannot fill the table.
create function public.registrar_error_frontend(
  p_operacion_id uuid, p_version text, p_entorno text, p_operacion text, p_tipo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.errores_frontend where creado_en > now() - interval '1 minute') >= 120 then
    return;
  end if;
  insert into public.errores_frontend (operacion_id, version, entorno, operacion, tipo)
  values (p_operacion_id, p_version, p_entorno, p_operacion, p_tipo)
  on conflict (operacion_id) do nothing;
exception when check_violation or not_null_violation then
  raise exception 'Evento de error no válido.' using errcode = '22023';
end $$;

-- Aggregate count for the health workflow's alert threshold; reveals no event content.
create function public.errores_frontend_recientes(p_minutos integer default 30)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.errores_frontend
   where creado_en > now() - make_interval(mins => least(greatest(coalesce(p_minutos, 30), 5), 1440));
$$;

revoke execute on function public.registrar_error_frontend(uuid, text, text, text, text),
  public.errores_frontend_recientes(integer) from public, anon;
grant execute on function public.registrar_error_frontend(uuid, text, text, text, text),
  public.errores_frontend_recientes(integer) to authenticated, service_role;

-- Retention: 14 days.
select cron.schedule(
  'retencion-errores-frontend',
  '40 6 * * *',
  $$delete from public.errores_frontend where creado_en < now() - interval '14 days'$$
);
