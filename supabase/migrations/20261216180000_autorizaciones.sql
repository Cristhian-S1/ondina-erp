-- Client decisions (#135): cancellation any day (#61), discounts only by administration (#140)
-- and expenses approved before they count (#144).

-- #61: a sale from a previous day can be cancelled; its units go back to the branch's bodega,
-- because that day's seller load was already settled. Same-day cancellation keeps returning
-- units to the seller's load. anular_venta signals the destination through ondina.anulacion_a_bodega.
create or replace function public.trg_venta_anular()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_a_bodega boolean := coalesce(current_setting('ondina.anulacion_a_bodega', true), '') = 'on';
begin
  perform private.bloquear_saldos(old.sucursal_id, old.vendedor_id);
  if old.envases_en_planta then
    for r in select p.tipo_empaque_id, sum(vd.envases_recibidos) cantidad
             from public.venta_detalles vd join public.productos p on p.id = vd.producto_id
             where vd.venta_id = old.id and p.tipo_empaque_id is not null
             group by p.tipo_empaque_id order by p.tipo_empaque_id loop
      update public.stock_envases set cantidad = cantidad - r.cantidad, modificado_en = now()
       where sucursal_id = old.sucursal_id and tipo_empaque_id = r.tipo_empaque_id;
    end loop;
  end if;
  for r in select producto_id, sum(cantidad) cantidad from public.venta_detalles
           where venta_id = old.id group by producto_id order by producto_id loop
    if v_a_bodega then
      insert into public.stock_bodega (sucursal_id, producto_id, cantidad, modificado_en)
      values (old.sucursal_id, r.producto_id, r.cantidad, now())
      on conflict (sucursal_id, producto_id)
      do update set cantidad = public.stock_bodega.cantidad + excluded.cantidad, modificado_en = now();
    else
      update public.carga_vendedor set cantidad = cantidad + r.cantidad, modificado_en = now()
       where vendedor_id = old.vendedor_id and producto_id = r.producto_id;
    end if;
  end loop;
  return new;
end;
$$;

create or replace function public.anular_venta(p_venta_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v record;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración puede anular ventas.' using errcode = '42501';
  end if;
  if char_length(v_motivo) not between 5 and 300 then
    raise exception 'Indica el motivo de la anulación (entre 5 y 300 caracteres).' using errcode = '22023';
  end if;
  select id, sucursal_id, anulado, creado_en into v from public.ventas where id = p_venta_id for update;
  if not found or not ((select private.es_admin_global()) or v.sucursal_id = (select private.mi_sucursal())) then
    raise exception 'La venta no existe o no pertenece a tu sucursal.' using errcode = 'P0002';
  end if;
  if v.anulado then
    raise exception 'La venta ya estaba anulada.' using errcode = '22023';
  end if;
  perform set_config('ondina.anulacion_a_bodega',
    case when (v.creado_en at time zone 'America/Santiago')::date < (now() at time zone 'America/Santiago')::date
         then 'on' else 'off' end, true);
  perform set_config('ondina.motivo', v_motivo, true);
  update public.ventas set anulado = true where id = p_venta_id;
  perform set_config('ondina.anulacion_a_bodega', 'off', true);
end;
$$;

-- #140: sellers register at list price; the branch administrator applies discounts afterwards.
create or replace function private.descuento_solo_administracion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.descuento > 0 and (select private.es_rol('vendedor')) then
    raise exception 'Los descuentos los aplica la administración. Registra la venta a precio de lista.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger venta_descuento_admin before insert on public.ventas
  for each row execute function private.descuento_solo_administracion();

create or replace function public.aplicar_descuento_venta(p_venta_id uuid, p_descuento numeric, p_motivo text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v record;
  v_bruto numeric;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración aplica descuentos.' using errcode = '42501';
  end if;
  if char_length(v_motivo) not between 5 and 300 then
    raise exception 'Indica el motivo del descuento (entre 5 y 300 caracteres).' using errcode = '22023';
  end if;
  select id, sucursal_id, anulado into v from public.ventas where id = p_venta_id for update;
  if not found or not ((select private.es_admin_global()) or v.sucursal_id = (select private.mi_sucursal())) then
    raise exception 'La venta no existe o no pertenece a tu sucursal.' using errcode = 'P0002';
  end if;
  if v.anulado then
    raise exception 'La venta está anulada.' using errcode = '22023';
  end if;
  select coalesce(sum(subtotal), 0) into v_bruto from public.venta_detalles where venta_id = p_venta_id;
  if p_descuento is null or p_descuento <> p_descuento or p_descuento < 0 or p_descuento > v_bruto then
    raise exception 'El descuento debe estar entre 0 y el total de la venta.' using errcode = '22023';
  end if;
  perform set_config('ondina.motivo', v_motivo, true);
  -- descuento_total_b3 recalculates total.
  update public.ventas set descuento = p_descuento where id = p_venta_id;
end;
$$;

-- #144: every expense waits for administrator approval. Existing expenses stay approved.
alter table public.gastos_extras
  add column estado text not null default 'aprobado' check (estado in ('pendiente', 'aprobado', 'rechazado')),
  add column revisado_por uuid references public.perfiles(id),
  add column revisado_en timestamptz,
  add column motivo_revision text check (motivo_revision is null or char_length(motivo_revision) <= 300);
alter table public.gastos_extras alter column estado set default 'pendiente';

-- Sellers insert directly (RLS), so the state is forced here rather than trusted from the client.
create or replace function private.gasto_nace_pendiente()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.estado := 'pendiente';
  new.revisado_por := null;
  new.revisado_en := null;
  new.motivo_revision := null;
  return new;
end;
$$;
create trigger gasto_pendiente before insert on public.gastos_extras
  for each row execute function private.gasto_nace_pendiente();

create or replace function public.revisar_gasto(p_gasto_id uuid, p_aprobar boolean, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  g record;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración revisa gastos.' using errcode = '42501';
  end if;
  if p_aprobar is null then
    raise exception 'Indica si apruebas o rechazas el gasto.' using errcode = '22023';
  end if;
  if not p_aprobar and (v_motivo is null or char_length(v_motivo) < 5) then
    raise exception 'Indica el motivo del rechazo (entre 5 y 300 caracteres).' using errcode = '22023';
  end if;
  if v_motivo is not null and char_length(v_motivo) > 300 then
    raise exception 'El motivo admite hasta 300 caracteres.' using errcode = '22023';
  end if;
  select id, sucursal_id, anulado, estado into g from public.gastos_extras where id = p_gasto_id for update;
  if not found or not ((select private.es_admin_global()) or g.sucursal_id = (select private.mi_sucursal())) then
    raise exception 'El gasto no existe o no pertenece a tu sucursal.' using errcode = 'P0002';
  end if;
  if g.anulado then
    raise exception 'El gasto está anulado.' using errcode = '22023';
  end if;
  if g.estado <> 'pendiente' then
    raise exception 'El gasto ya fue revisado.' using errcode = '22023';
  end if;
  if v_motivo is not null then perform set_config('ondina.motivo', v_motivo, true); end if;
  update public.gastos_extras
     set estado = case when p_aprobar then 'aprobado' else 'rechazado' end,
         revisado_por = (select auth.uid()), revisado_en = now(), motivo_revision = v_motivo
   where id = p_gasto_id;
end;
$$;

revoke all on function public.aplicar_descuento_venta(uuid, numeric, text) from public, anon;
grant execute on function public.aplicar_descuento_venta(uuid, numeric, text) to authenticated, service_role;
revoke all on function public.revisar_gasto(uuid, boolean, text) from public, anon;
grant execute on function public.revisar_gasto(uuid, boolean, text) to authenticated, service_role;
revoke all on function private.descuento_solo_administracion() from public, anon, authenticated;
revoke all on function private.gasto_nace_pendiente() from public, anon, authenticated;
