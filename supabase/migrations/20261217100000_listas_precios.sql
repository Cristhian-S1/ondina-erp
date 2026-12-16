-- #139: the client's price list has up to three prices per product. precio_base stays the unit
-- price; precio_mayor applies to wholesale customers and precio_departamento to apartment
-- delivery customers. Both are optional (null = use precio_base). The existing auditoria_b3
-- trigger on productos keeps the price history.
alter table public.productos
  add column precio_mayor numeric(12,2) check (precio_mayor >= 0 and precio_mayor <= 10000000),
  add column precio_departamento numeric(12,2) check (precio_departamento >= 0 and precio_departamento <= 10000000);

-- Apartment delivery is a customer type, so the sale form picks its price from the customer.
alter table public.clientes drop constraint clientes_tipo_check;
alter table public.clientes add constraint clientes_tipo_check
  check (tipo = any (array['mayorista', 'minorista', 'ocasional', 'departamento']));

drop function public.guardar_producto(uuid, text, text, uuid, numeric, boolean);

create function public.guardar_producto(
  p_id uuid, p_nombre text, p_tipo text, p_tipo_empaque_id uuid, p_precio_base numeric, p_activo boolean,
  p_precio_mayor numeric default null, p_precio_departamento numeric default null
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
  if (p_precio_mayor is not null and (p_precio_mayor < 0 or p_precio_mayor > 10000000))
     or (p_precio_departamento is not null and (p_precio_departamento < 0 or p_precio_departamento > 10000000)) then
    raise exception 'Los precios por mayor y departamento deben estar entre 0 y 10.000.000.' using errcode = '22023';
  end if;
  if p_tipo_empaque_id is not null and not exists (select 1 from public.tipos_empaque where id = p_tipo_empaque_id) then
    raise exception 'El tipo de empaque no existe.' using errcode = '22023';
  end if;
  begin
    if v_id is null then
      insert into public.productos (nombre, tipo, tipo_empaque_id, precio_base, activo, precio_mayor, precio_departamento)
      values (v_nombre, p_tipo, p_tipo_empaque_id, p_precio_base, coalesce(p_activo, true), p_precio_mayor, p_precio_departamento)
      returning id into v_id;
    else
      update public.productos
         set nombre = v_nombre, tipo = p_tipo, tipo_empaque_id = p_tipo_empaque_id,
             precio_base = p_precio_base, activo = coalesce(p_activo, activo),
             precio_mayor = p_precio_mayor, precio_departamento = p_precio_departamento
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

revoke all on function public.guardar_producto(uuid, text, text, uuid, numeric, boolean, numeric, numeric) from public, anon;
grant execute on function public.guardar_producto(uuid, text, text, uuid, numeric, boolean, numeric, numeric) to authenticated, service_role;
