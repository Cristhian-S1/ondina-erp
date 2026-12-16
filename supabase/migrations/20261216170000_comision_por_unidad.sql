-- #138 (client decision #135): commission is a fixed amount per unit sold, per product
-- (20 L $100, 10 L $40, ice $40). monto_fijo now multiplies the units of the line instead of
-- counting sales once, and a rule may target one product, which wins over the rule for its type.
-- Production has no sales and no monto_fijo rules, so no past commission changes meaning.

alter table public.reglas_comision add column producto_id uuid references public.productos(id);
create index reglas_comision_producto_idx on public.reglas_comision (producto_id);

-- One open rule per (type, product or none) at any instant.
alter table public.reglas_comision drop constraint reglas_comision_no_solapamiento_b3;
alter table public.reglas_comision add constraint reglas_comision_no_solapamiento_b3
  exclude using gist (
    tipo_producto with =,
    (coalesce(producto_id, '00000000-0000-0000-0000-000000000000'::uuid)) with =,
    tstzrange(vigente_desde, vigente_hasta, '[)') with &&
  );

-- Same history guard as b3, scoped to the rule's product when it has one.
create or replace function private.proteger_regla_historica()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and exists(
    select 1 from public.ventas v join public.venta_detalles vd on vd.venta_id = v.id join public.productos p on p.id = vd.producto_id
    where p.tipo = old.tipo_producto and (old.producto_id is null or p.id = old.producto_id)
      and tstzrange(old.vigente_desde, old.vigente_hasta, '[)') @> v.creado_en) then
    if tg_op = 'DELETE' then raise exception 'No se puede modificar una regla de comisión histórica.'; end if;
    if (new.tipo_producto, new.producto_id, new.porcentaje, new.monto_fijo, new.vigente_desde)
         is distinct from (old.tipo_producto, old.producto_id, old.porcentaje, old.monto_fijo, old.vigente_desde)
       or exists(select 1 from public.ventas v join public.venta_detalles vd on vd.venta_id = v.id join public.productos p on p.id = vd.producto_id
         where p.tipo = old.tipo_producto and (old.producto_id is null or p.id = old.producto_id)
           and tstzrange(old.vigente_desde, old.vigente_hasta, '[)') @> v.creado_en
           and not (tstzrange(new.vigente_desde, new.vigente_hasta, '[)') @> v.creado_en)) then
      raise exception 'No se puede modificar una regla de comisión histórica.';
    end if;
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and (new.tipo_producto, new.producto_id, new.vigente_desde, new.vigente_hasta)
       is distinct from (old.tipo_producto, old.producto_id, old.vigente_desde, old.vigente_hasta)) then
    if exists(select 1 from public.ventas v join public.venta_detalles vd on vd.venta_id = v.id join public.productos p on p.id = vd.producto_id
      where p.tipo = new.tipo_producto and (new.producto_id is null or p.id = new.producto_id)
        and tstzrange(new.vigente_desde, new.vigente_hasta, '[)') @> v.creado_en
        and (tg_op = 'INSERT' or not (tstzrange(old.vigente_desde, old.vigente_hasta, '[)') @> v.creado_en))) then
      raise exception 'Una regla nueva no puede cambiar comisiones de ventas anteriores.';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

-- Percentage keeps the prorated net base (D-COM-1); the fixed amount is per unit.
-- unidades is appended so existing columns keep their position.
create or replace view public.v_comision_vendedor with (security_invoker = true) as
with lineas as (
  select v.id, v.vendedor_id, v.creado_en, p.tipo, vd.subtotal, vd.cantidad,
    sum(vd.subtotal) over (partition by v.id) bruto, v.descuento, r.porcentaje, r.monto_fijo
  from public.ventas v
  join public.venta_detalles vd on vd.venta_id = v.id
  join public.productos p on p.id = vd.producto_id
  left join lateral (
    select r1.porcentaje, r1.monto_fijo from public.reglas_comision r1
    where r1.tipo_producto = p.tipo and (r1.producto_id = p.id or r1.producto_id is null)
      and tstzrange(r1.vigente_desde, r1.vigente_hasta, '[)') @> v.creado_en
    order by r1.producto_id nulls last
    limit 1
  ) r on true
  where not v.anulado
), netas as (
  select *, case when bruto > 0 then subtotal * greatest(bruto - descuento, 0) / bruto else 0 end base from lineas
)
select vendedor_id, (creado_en at time zone 'America/Santiago')::date jornada, tipo,
  sum(base) base_comision, porcentaje, monto_fijo, count(distinct id) ventas_del_tipo,
  round(coalesce(sum(base) * porcentaje / 100, 0) + sum(cantidad) * coalesce(monto_fijo, 0), 2) comision,
  sum(cantidad)::integer unidades
from netas
group by vendedor_id, (creado_en at time zone 'America/Santiago')::date, tipo, porcentaje, monto_fijo;

-- HU-15 + #138: optional product; a product rule must match the type it is filed under.
drop function public.nueva_regla_comision(text, numeric, numeric);
create function public.nueva_regla_comision(
  p_tipo text, p_porcentaje numeric, p_monto_fijo numeric, p_producto_id uuid default null
)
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
  if p_producto_id is not null and not exists(
    select 1 from public.productos where id = p_producto_id and tipo = p_tipo) then
    raise exception 'El producto no existe o no es del tipo indicado.' using errcode = '22023';
  end if;
  if p_porcentaje is null and p_monto_fijo is null then
    raise exception 'Indica un porcentaje, un monto fijo por unidad o ambos.' using errcode = '22023';
  end if;
  if p_porcentaje is not null and (p_porcentaje < 0 or p_porcentaje > 100) then
    raise exception 'El porcentaje debe estar entre 0 y 100.' using errcode = '22023';
  end if;
  if p_monto_fijo is not null and (p_monto_fijo < 0 or p_monto_fijo > 1000000) then
    raise exception 'El monto fijo debe estar entre 0 y 1.000.000.' using errcode = '22023';
  end if;
  update public.reglas_comision
     set vigente_hasta = v_desde
   where tipo_producto = p_tipo and producto_id is not distinct from p_producto_id
     and vigente_desde < v_desde and (vigente_hasta is null or vigente_hasta > v_desde);
  insert into public.reglas_comision (tipo_producto, producto_id, porcentaje, monto_fijo, vigente_desde, creado_por)
  values (p_tipo, p_producto_id, p_porcentaje, p_monto_fijo, v_desde, (select auth.uid()));
end;
$$;

revoke all on function public.nueva_regla_comision(text, numeric, numeric, uuid) from public, anon;
grant execute on function public.nueva_regla_comision(text, numeric, numeric, uuid) to authenticated, service_role;
