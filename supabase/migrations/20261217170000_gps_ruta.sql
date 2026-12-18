-- HU-16 (#64). Client decision 2026-12-16: purpose is coordinating deliveries and orders, seller
-- safety and confirming visits; admins see the day's route; keep 30 days; capture only within
-- working hours. Positions arrive only while the seller has the app open and sharing switched on.

alter table public.ubicaciones_vendedores
  add column precision_m integer check (precision_m is null or precision_m between 0 and 100000);

-- Working hours (Chile time) during which positions are stored. Provisional defaults until the
-- company confirms the contract hours; administrators change them in `configuracion`.
insert into public.configuracion (clave, valor) values
  ('gps_jornada_inicio', '08:00'),
  ('gps_jornada_fin', '20:00')
on conflict (clave) do nothing;

-- Positions are written only through the RPC below, which enforces hours and frequency.
drop policy if exists ubicaciones_vendedores_insert_b2 on public.ubicaciones_vendedores;
revoke insert on public.ubicaciones_vendedores from authenticated;
revoke usage on sequence public.ubicaciones_vendedores_id_seq from authenticated;

-- Stores the seller's position. Returns false (stores nothing) outside working hours or when the
-- last stored point is under two minutes old.
create function public.registrar_ubicacion(p_latitud numeric, p_longitud numeric, p_precision_m integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_ahora time := (now() at time zone 'America/Santiago')::time;
  v_inicio time;
  v_fin time;
begin
  if not (select private.es_rol('vendedor')) then
    raise exception 'Solo los vendedores comparten su ubicación.' using errcode = '42501';
  end if;
  if p_latitud is null or p_longitud is null or p_latitud not between -90 and 90 or p_longitud not between -180 and 180 then
    raise exception 'Ubicación no válida.' using errcode = '22023';
  end if;
  select valor::time into v_inicio from public.configuracion where clave = 'gps_jornada_inicio';
  select valor::time into v_fin from public.configuracion where clave = 'gps_jornada_fin';
  if v_inicio is null or v_fin is null or v_ahora < v_inicio or v_ahora >= v_fin then
    return false;
  end if;
  if exists (select 1 from public.ubicaciones_vendedores
              where vendedor_id = auth.uid() and registrado_en > now() - interval '2 minutes') then
    return false;
  end if;
  insert into public.ubicaciones_vendedores (vendedor_id, latitud, longitud, precision_m)
  values (auth.uid(), round(p_latitud, 6), round(p_longitud, 6),
          case when p_precision_m is null then null else least(greatest(p_precision_m, 0), 100000) end);
  return true;
end $$;
revoke execute on function public.registrar_ubicacion(numeric, numeric, integer) from public, anon;
grant execute on function public.registrar_ubicacion(numeric, numeric, integer) to authenticated, service_role;

-- Retention: 30 days (was 90). cron.schedule with an existing name replaces the job.
select cron.schedule(
  'retencion-ubicaciones-vendedores',
  '30 6 * * *',
  $$delete from public.ubicaciones_vendedores where registrado_en < now() - interval '30 days'$$
);
