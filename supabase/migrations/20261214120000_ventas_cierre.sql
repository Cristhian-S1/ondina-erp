-- Sales module closeout (2026-12-14): HU-06 option A and HU-07 expense receipts.
-- HU-05 needs no schema change: B3 already records containers received by the seller
-- without crediting plant stock, and v_bidones_vacios_vendedor nets them against returns.

-- HU-06: registrar_venta accepts the type and folio of a document issued outside Ondina.
drop function public.registrar_venta(uuid,text,jsonb,numeric,text,uuid);
CREATE OR REPLACE FUNCTION "public"."registrar_venta"("p_cliente_id" "uuid", "p_metodo_pago" "text", "p_detalles" "jsonb", "p_descuento" numeric DEFAULT 0, "p_observaciones" "text" DEFAULT NULL::"text", "p_idempotency_key" uuid DEFAULT NULL, "p_tipo_documento" "text" DEFAULT NULL::"text", "p_folio_documento" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    v_cliente       public.clientes%rowtype;
    v_sucursal_id   uuid;
    v_vendedor      uuid := auth.uid();
    v_detalle       jsonb;
    v_venta_id      uuid;
    v_producto      uuid;
    v_cantidad      integer;
    v_precio        numeric;
    v_envases       integer;
    v_folio         text := nullif(btrim(p_folio_documento), '');
begin
    if not (private.es_rol('vendedor') or private.es_rol('administrador')) then raise exception 'No tienes permisos para registrar ventas.'; end if;
    if p_idempotency_key is not null then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('registrar_venta:' || p_idempotency_key::text,0));
      select id into v_venta_id from public.ventas where idempotency_key=p_idempotency_key and creado_por=auth.uid() and (private.es_admin_global() or sucursal_id=private.mi_sucursal());
      if found then return v_venta_id; end if;
      if exists(select 1 from public.ventas where idempotency_key=p_idempotency_key) then raise exception 'La clave de reintento pertenece a otra operación.'; end if;
    end if;
    if v_vendedor is null then
        raise exception 'No hay un usuario autenticado';
    end if;

    if not (private.es_rol('vendedor') or private.es_rol('administrador')) then
        raise exception 'No tienes permisos para registrar ventas.';
    end if;
    if coalesce(p_descuento,0) in ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric) then
        raise exception 'El descuento debe ser un número finito.';
    end if;
    if p_detalles is null or jsonb_typeof(p_detalles) <> 'array' then
        raise exception 'El formato de los detalles de venta no es válido.';
    end if;
    if jsonb_array_length(p_detalles) = 0 then
        raise exception 'La venta debe incluir al menos un detalle';
    end if;

    if p_metodo_pago is null or p_metodo_pago not in ('efectivo', 'transferencia') then
        raise exception 'Método de pago inválido (efectivo o transferencia)';
    end if;

    -- HU-06 (option A): reference to a boleta/factura issued outside Ondina; it is not a tax document.
    if p_tipo_documento is null and v_folio is not null then
        raise exception 'Indica si el documento es boleta o factura.';
    end if;
    if p_tipo_documento is not null then
        if p_tipo_documento not in ('boleta', 'factura') then
            raise exception 'Tipo de documento inválido (boleta o factura).';
        end if;
        if v_folio is null or v_folio !~ '^[0-9]{1,18}$' then
            raise exception 'El folio del documento debe tener solo números (máximo 18 dígitos).';
        end if;
        if exists (select 1 from public.ventas where tipo_documento = p_tipo_documento and folio_documento = v_folio) then
            raise exception 'El folio % de % ya está registrado en otra venta.', v_folio, p_tipo_documento;
        end if;
    end if;

    select * into v_cliente from public.clientes
    where id = p_cliente_id and activo
      and (private.es_admin_global() or sucursal_id = private.mi_sucursal())
      and (private.es_rol('administrador') or vendedor_id = auth.uid());
    if v_cliente.id is null then
        raise exception 'Cliente inexistente o fuera de su cartera/sucursal';
    end if;

    v_sucursal_id := v_cliente.sucursal_id;
    -- Administration acts on the client's seller, retaining the authenticated actor.
    if private.es_rol('administrador') then
        v_vendedor := v_cliente.vendedor_id;
    end if;
    if not exists (select 1 from public.perfiles where id = v_vendedor
                   and activo and rol = 'vendedor' and sucursal_id = v_sucursal_id) then
        raise exception 'El vendedor no existe o está desactivado.';
    end if;
    insert into public.ventas (
        sucursal_id, vendedor_id, cliente_id,
        metodo_pago, descuento, total, observaciones,
        creado_por, idempotency_key, tipo_documento, folio_documento
    )
    values (
        v_sucursal_id, v_vendedor, p_cliente_id,
        p_metodo_pago, coalesce(p_descuento, 0), 0, p_observaciones,
        auth.uid(), p_idempotency_key, p_tipo_documento, v_folio
    )
    returning id into v_venta_id;

    for v_detalle in select value from jsonb_array_elements(p_detalles) order by value->>'producto_id' loop
        v_producto := (v_detalle ->> 'producto_id')::uuid;
        v_cantidad := (v_detalle ->> 'cantidad')::integer;
        v_precio   := (v_detalle ->> 'precio_unitario')::numeric;
        v_envases  := coalesce((v_detalle ->> 'envases_recibidos')::integer, 0);

        if v_producto is null or v_cantidad is null or v_precio is null then
            raise exception 'Detalle de venta incompleto (producto_id, cantidad y precio_unitario son obligatorios)';
        end if;
        if v_cantidad <= 0 then
            raise exception 'La cantidad debe ser mayor que cero';
        end if;
        if v_precio in ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric) then
            raise exception 'El precio unitario debe ser un número finito.';
        end if;
        if not exists (select 1 from public.productos where id = v_producto and activo) then
            raise exception 'El producto no existe o está desactivado';
        end if;
        if v_precio < 0 then
            raise exception 'El precio unitario no puede ser negativo';
        end if;

        insert into public.venta_detalles (
            venta_id, producto_id, cantidad,
            precio_unitario, envases_recibidos
        )
        values (
            v_venta_id, v_producto, v_cantidad,
            v_precio, v_envases
        );
    end loop;

    return v_venta_id;
end;
$$;

revoke execute on function public.registrar_venta(uuid,text,jsonb,numeric,text,uuid,text,text) from public, anon;
grant execute on function public.registrar_venta(uuid,text,jsonb,numeric,text,uuid,text,text) to authenticated, service_role;

-- HU-07: private bucket for expense receipt photos, path {sucursal_id}/{vendedor_id}/{gasto_id}.jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes-gastos', 'comprobantes-gastos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Sellers upload only into their own sucursal/seller folder. No UPDATE or DELETE policy:
-- a stored receipt cannot be overwritten or removed by the seller (RNF-10, RNF-14).
create policy comprobantes_gastos_insert_b7 on storage.objects for insert to authenticated
with check (
  bucket_id = 'comprobantes-gastos'
  and (select private.es_rol('vendedor'))
  and (storage.foldername(name))[1] = (select private.mi_sucursal())::text
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
);

create policy comprobantes_gastos_select_b7 on storage.objects for select to authenticated
using (
  bucket_id = 'comprobantes-gastos'
  and (
    ((select private.es_rol('vendedor'))
      and (storage.foldername(name))[1] = (select private.mi_sucursal())::text
      and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((select private.es_rol('administrador'))
      and ((select private.es_admin_global()) or (storage.foldername(name))[1] = (select private.mi_sucursal())::text))
  )
);

-- The expense row stores the object path, never a URL; the path must match the row and the object must exist.
create or replace function private.validar_comprobante_gasto()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.comprobante_url is null then
    return new;
  end if;
  if new.comprobante_url is distinct from format('%s/%s/%s.jpg', new.sucursal_id, new.vendedor_id, new.id) then
    raise exception 'La ruta del comprobante no corresponde al gasto.';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'comprobantes-gastos' and name = new.comprobante_url) then
    raise exception 'El comprobante no se ha subido. Vuelve a intentarlo.';
  end if;
  return new;
end;
$$;
revoke execute on function private.validar_comprobante_gasto() from public, anon, authenticated;

create trigger gastos_comprobante_b7
  before insert or update of comprobante_url on public.gastos_extras
  for each row execute function private.validar_comprobante_gasto();

-- HU-05: the seller reads only their own daily container balance (received in sales minus returned
-- to bodega). A definer function keeps devoluciones_envases and the view closed to sellers (B2 matrix).
create or replace function public.mis_bidones_vacios(p_fecha date default ((now() at time zone 'America/Santiago')::date))
returns table (tipo_empaque_id uuid, empaque_nombre text, cantidad bigint)
language sql
stable
security definer
set search_path to ''
as $$
  select v.tipo_empaque_id, v.empaque_nombre, v.cantidad
  from public.v_bidones_vacios_vendedor v
  where (select private.es_rol('vendedor'))
    and v.vendedor_id = (select auth.uid())
    and v.fecha = p_fecha
  order by v.empaque_nombre;
$$;
revoke execute on function public.mis_bidones_vacios(date) from public, anon;
grant execute on function public.mis_bidones_vacios(date) to authenticated, service_role;
