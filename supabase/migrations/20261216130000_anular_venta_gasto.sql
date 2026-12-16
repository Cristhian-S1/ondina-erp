-- HU-13 (ventas): administrators cancel a sale or an expense with a reason. The existing triggers
-- return the sold quantities to the seller's load, reverse envases and write the audit row
-- (accion ANULACION, motivo from ondina.motivo). Rows are never edited or deleted.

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
  -- Later the seller may have returned stock to bodega; restoring an old sale's load would invent stock.
  if (v.creado_en at time zone 'America/Santiago')::date <> (now() at time zone 'America/Santiago')::date then
    raise exception 'Solo se pueden anular ventas del día. Para días anteriores corrige con un ajuste de bodega.' using errcode = '22023';
  end if;
  perform set_config('ondina.motivo', v_motivo, true);
  update public.ventas set anulado = true where id = p_venta_id;
end;
$$;

create or replace function public.anular_gasto(p_gasto_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  g record;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración puede anular gastos.' using errcode = '42501';
  end if;
  if char_length(v_motivo) not between 5 and 300 then
    raise exception 'Indica el motivo de la anulación (entre 5 y 300 caracteres).' using errcode = '22023';
  end if;
  select id, sucursal_id, anulado into g from public.gastos_extras where id = p_gasto_id for update;
  if not found or not ((select private.es_admin_global()) or g.sucursal_id = (select private.mi_sucursal())) then
    raise exception 'El gasto no existe o no pertenece a tu sucursal.' using errcode = 'P0002';
  end if;
  if g.anulado then
    raise exception 'El gasto ya estaba anulado.' using errcode = '22023';
  end if;
  perform set_config('ondina.motivo', v_motivo, true);
  update public.gastos_extras set anulado = true where id = p_gasto_id;
end;
$$;

revoke execute on function public.anular_venta(uuid, text), public.anular_gasto(uuid, text) from public, anon;
grant execute on function public.anular_venta(uuid, text), public.anular_gasto(uuid, text) to authenticated, service_role;
