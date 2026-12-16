-- Administration screens for sales (HU-11, HU-12, HU-14, HU-15, HU-17).
-- Catalog, commission rules and the inactivity period are global, so only the global
-- administrator changes them; history stays intact through the existing *_historica triggers
-- and every change is audited by auditoria_b3 (reglas_comision, configuracion).

-- HU-17: create or edit a product. Products are never deleted, only deactivated.
create or replace function public.guardar_producto(
  p_id uuid, p_nombre text, p_tipo text, p_tipo_empaque_id uuid, p_precio_base numeric, p_activo boolean
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_id uuid := p_id;
begin
  if not (select private.es_admin_global()) then
    raise exception 'Solo la administración general modifica el catálogo.' using errcode = '42501';
  end if;
  if char_length(v_nombre) not between 2 and 80 then
    raise exception 'El nombre debe tener entre 2 y 80 caracteres.' using errcode = '22023';
  end if;
  if p_tipo is null or p_tipo not in ('agua', 'hielo') then
    raise exception 'El tipo debe ser agua o hielo.' using errcode = '22023';
  end if;
  if p_precio_base is null or p_precio_base < 0 or p_precio_base > 10000000 then
    raise exception 'El precio base debe estar entre 0 y 10.000.000.' using errcode = '22023';
  end if;
  if p_tipo_empaque_id is not null and not exists (select 1 from public.tipos_empaque where id = p_tipo_empaque_id) then
    raise exception 'El tipo de empaque no existe.' using errcode = '22023';
  end if;
  begin
    if v_id is null then
      insert into public.productos (nombre, tipo, tipo_empaque_id, precio_base, activo)
      values (v_nombre, p_tipo, p_tipo_empaque_id, p_precio_base, coalesce(p_activo, true))
      returning id into v_id;
    else
      update public.productos
         set nombre = v_nombre, tipo = p_tipo, tipo_empaque_id = p_tipo_empaque_id,
             precio_base = p_precio_base, activo = coalesce(p_activo, activo)
       where id = v_id;
      if not found then
        raise exception 'El producto no existe.' using errcode = 'P0002';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'Ya existe un producto con ese nombre.' using errcode = '22023';
  end;
  return v_id;
end;
$$;

-- HU-15: a new rule closes the current one at now(); sales keep the rule in force when they were made.
create or replace function public.nueva_regla_comision(p_tipo text, p_porcentaje numeric, p_monto_fijo numeric)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  -- clock_timestamp, not now(): sales already committed must stay under the previous rule.
  v_desde timestamptz := clock_timestamp();
begin
  if not (select private.es_admin_global()) then
    raise exception 'Solo la administración general modifica las comisiones.' using errcode = '42501';
  end if;
  if p_tipo is null or p_tipo not in ('agua', 'hielo') then
    raise exception 'El tipo debe ser agua o hielo.' using errcode = '22023';
  end if;
  if p_porcentaje is null and p_monto_fijo is null then
    raise exception 'Indica un porcentaje, un monto fijo por venta o ambos.' using errcode = '22023';
  end if;
  if p_porcentaje is not null and (p_porcentaje < 0 or p_porcentaje > 100) then
    raise exception 'El porcentaje debe estar entre 0 y 100.' using errcode = '22023';
  end if;
  if p_monto_fijo is not null and (p_monto_fijo < 0 or p_monto_fijo > 1000000) then
    raise exception 'El monto fijo debe estar entre 0 y 1.000.000.' using errcode = '22023';
  end if;
  update public.reglas_comision
     set vigente_hasta = v_desde
   where tipo_producto = p_tipo and vigente_desde < v_desde and (vigente_hasta is null or vigente_hasta > v_desde);
  insert into public.reglas_comision (tipo_producto, porcentaje, monto_fijo, vigente_desde, creado_por)
  values (p_tipo, p_porcentaje, p_monto_fijo, v_desde, (select auth.uid()));
end;
$$;

-- HU-12: days without purchases before a customer counts as inactive.
create or replace function public.configurar_dias_inactividad(p_dias integer)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not (select private.es_admin_global()) then
    raise exception 'Solo la administración general modifica este ajuste.' using errcode = '42501';
  end if;
  if p_dias is null or p_dias not between 1 and 365 then
    raise exception 'El periodo debe estar entre 1 y 365 días.' using errcode = '22023';
  end if;
  insert into public.configuracion (clave, valor, descripcion, modificado_por, modificado_en)
  values ('dias_inactividad_cliente', p_dias::text, 'Días sin compras para considerar inactivo a un cliente', (select auth.uid()), now())
  on conflict (clave) do update
    set valor = excluded.valor, modificado_por = excluded.modificado_por, modificado_en = excluded.modificado_en;
end;
$$;

-- HU-11/HU-12: purchase summary per active customer, inactive ones first. A customer created
-- recently is not inactive just because they have not bought yet.
create or replace function public.clientes_seguimiento(p_sucursal_id uuid default null)
returns table (
  cliente_id uuid, nombre text, sucursal_id uuid, vendedor_id uuid, vendedor text,
  compras bigint, total_comprado numeric, ultima_compra timestamptz,
  dias_sin_comprar integer, dias_configurados integer, inactivo boolean
)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_global boolean := (select private.es_admin_global());
  v_sucursal uuid;
  v_dias integer;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración puede ver el seguimiento de clientes.' using errcode = '42501';
  end if;
  v_sucursal := case when v_global then p_sucursal_id else (select private.mi_sucursal()) end;
  select coalesce((select c.valor::integer from public.configuracion c where c.clave = 'dias_inactividad_cliente'), 7)
    into v_dias;
  return query
  with resumen as (
    select c.id, c.nombre, c.sucursal_id, c.vendedor_id, c.creado_en,
           count(v.id) as compras, coalesce(sum(v.total), 0) as total, max(v.creado_en) as ultima
      from public.clientes c
      left join public.ventas v on v.cliente_id = c.id and not v.anulado
     where c.activo and (v_sucursal is null or c.sucursal_id = v_sucursal)
     group by c.id
  )
  select r.id, r.nombre, r.sucursal_id, r.vendedor_id, btrim(p.nombres || ' ' || p.apellidos),
         r.compras, r.total, r.ultima,
         ((now() at time zone 'America/Santiago')::date - (coalesce(r.ultima, r.creado_en) at time zone 'America/Santiago')::date),
         v_dias,
         ((now() at time zone 'America/Santiago')::date - (coalesce(r.ultima, r.creado_en) at time zone 'America/Santiago')::date) >= v_dias
    from resumen r
    left join public.perfiles p on p.id = r.vendedor_id
   order by 11 desc, 9 desc, r.nombre;
end;
$$;

-- HU-14: sales report. SECURITY INVOKER, so RLS limits a branch administrator to their branch.
-- Line amounts are net of the sale discount, prorated like v_comision_vendedor.
create or replace function public.reporte_ventas(
  p_desde date, p_hasta date, p_agrupacion text default 'dia',
  p_sucursal_id uuid default null, p_vendedor_id uuid default null, p_producto_id uuid default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path to ''
as $$
declare
  v_trunc text;
  v_resultado jsonb;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración puede ver reportes.' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 366 then
    raise exception 'Elige un rango de fechas válido (máximo un año).' using errcode = '22023';
  end if;
  v_trunc := case p_agrupacion when 'dia' then 'day' when 'semana' then 'week' when 'mes' then 'month' end;
  if v_trunc is null then
    raise exception 'Agrupación inválida.' using errcode = '22023';
  end if;

  with lineas as (
    select v.id as venta_id, v.vendedor_id, vd.producto_id, vd.cantidad, vd.subtotal, v.descuento,
           (v.creado_en at time zone 'America/Santiago')::date as fecha,
           sum(vd.subtotal) over (partition by v.id) as bruto
      from public.ventas v
      join public.venta_detalles vd on vd.venta_id = v.id
     where not v.anulado
       and v.creado_en >= (p_desde::timestamp at time zone 'America/Santiago')
       and v.creado_en < ((p_hasta + 1)::timestamp at time zone 'America/Santiago')
       and (p_sucursal_id is null or v.sucursal_id = p_sucursal_id)
       and (p_vendedor_id is null or v.vendedor_id = p_vendedor_id)
  ), f as (
    select l.venta_id, l.vendedor_id, l.producto_id, l.cantidad, l.fecha,
           case when l.bruto > 0 then l.subtotal * greatest(l.bruto - l.descuento, 0) / l.bruto else 0 end as neto
      from lineas l
     where p_producto_id is null or l.producto_id = p_producto_id
  )
  select jsonb_build_object(
    'total', coalesce(round(sum(f.neto)), 0),
    'ventas', count(distinct f.venta_id),
    'unidades', coalesce(sum(f.cantidad), 0),
    'por_periodo', coalesce((
      select jsonb_agg(x order by x.periodo) from (
        select date_trunc(v_trunc, f2.fecha)::date as periodo, round(sum(f2.neto)) as total,
               count(distinct f2.venta_id) as ventas, sum(f2.cantidad) as unidades
          from f f2 group by 1) x), '[]'::jsonb),
    'por_vendedor', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select f2.vendedor_id, btrim(p.nombres || ' ' || p.apellidos) as vendedor, round(sum(f2.neto)) as total,
               count(distinct f2.venta_id) as ventas, sum(f2.cantidad) as unidades,
               (select coalesce(sum(c.comision), 0) from public.v_comision_vendedor c
                 where c.vendedor_id = f2.vendedor_id and c.jornada between p_desde and p_hasta) as comision
          from f f2 left join public.perfiles p on p.id = f2.vendedor_id
         group by f2.vendedor_id, p.nombres, p.apellidos) x), '[]'::jsonb),
    'por_producto', coalesce((
      select jsonb_agg(x order by x.total desc) from (
        select f2.producto_id, pr.nombre as producto, round(sum(f2.neto)) as total,
               count(distinct f2.venta_id) as ventas, sum(f2.cantidad) as unidades
          from f f2 join public.productos pr on pr.id = f2.producto_id
         group by f2.producto_id, pr.nombre) x), '[]'::jsonb)
  ) into v_resultado
  from f;
  return v_resultado;
end;
$$;

revoke all on function public.guardar_producto(uuid, text, text, uuid, numeric, boolean) from public, anon;
revoke all on function public.nueva_regla_comision(text, numeric, numeric) from public, anon;
revoke all on function public.configurar_dias_inactividad(integer) from public, anon;
revoke all on function public.clientes_seguimiento(uuid) from public, anon;
revoke all on function public.reporte_ventas(date, date, text, uuid, uuid, uuid) from public, anon;
grant execute on function public.guardar_producto(uuid, text, text, uuid, numeric, boolean) to authenticated, service_role;
grant execute on function public.nueva_regla_comision(text, numeric, numeric) to authenticated, service_role;
grant execute on function public.configurar_dias_inactividad(integer) to authenticated, service_role;
grant execute on function public.clientes_seguimiento(uuid) to authenticated, service_role;
grant execute on function public.reporte_ventas(date, date, text, uuid, uuid, uuid) to authenticated, service_role;
