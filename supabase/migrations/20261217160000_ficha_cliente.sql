-- #141: ficha completa del cliente, bienes en comodato, bidones de la empresa en el cliente,
-- reasignación (individual o repartiendo una cartera) y carga inicial desde papel.

alter table public.clientes
  add column rut text,
  add column nombre_local text,
  add column nombre_dueno text,
  add column latitud numeric(9, 6),
  add column longitud numeric(9, 6),
  add column dias_visita text[] not null default '{}',
  add column bidones_en_cliente integer not null default 0,
  add constraint clientes_rut_check check (rut is null or rut ~ '^[0-9]{1,8}-[0-9K]$'),
  add constraint clientes_nombre_local_check check (nombre_local is null or length(nombre_local) between 1 and 120),
  add constraint clientes_nombre_dueno_check check (nombre_dueno is null or length(nombre_dueno) between 1 and 120),
  add constraint clientes_ubicacion_check check (
    (latitud is null) = (longitud is null)
    and (latitud is null or (latitud between -90 and 90 and longitud between -180 and 180))),
  add constraint clientes_dias_visita_check check (dias_visita <@ array['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']),
  add constraint clientes_bidones_check check (bidones_en_cliente between 0 and 10000);

create unique index clientes_sucursal_rut_key on public.clientes (sucursal_id, rut) where rut is not null;

create trigger auditoria_b3 after insert or update or delete on public.clientes
  for each row execute function public.fn_auditoria_simple();

-- Bienes de la empresa entregados en comodato (dispensadores, refrigeradores...). Se escribe
-- solo por RPC; se lee con la misma visibilidad que el cliente.
create table public.comodatos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null,
  sucursal_id uuid not null,
  descripcion text not null check (length(btrim(descripcion)) between 2 and 120),
  cantidad integer not null check (cantidad between 1 and 1000),
  entregado_en timestamptz not null default now(),
  entregado_por uuid not null references public.perfiles (id),
  retirado_en timestamptz,
  retirado_por uuid references public.perfiles (id),
  motivo_retiro text check (motivo_retiro is null or length(btrim(motivo_retiro)) between 3 and 300),
  foreign key (cliente_id, sucursal_id) references public.clientes (id, sucursal_id),
  check ((retirado_en is null) = (retirado_por is null) and (retirado_en is null) = (motivo_retiro is null))
);
create index comodatos_cliente_idx on public.comodatos (cliente_id);
alter table public.comodatos enable row level security;
create policy comodatos_select on public.comodatos for select to authenticated
  using (exists (select 1 from public.clientes c where c.id = comodatos.cliente_id));
grant select on public.comodatos to authenticated;
create trigger auditoria_b3 after insert or update or delete on public.comodatos
  for each row execute function public.fn_auditoria_simple();

-- El dueño (#146) lee los comodatos como lee los clientes: la política de arriba ya lo cubre.

-- Quién puede tocar la ficha: el vendedor dueño de la ruta o la administración de su sucursal.
create function private.exigir_gestion_cliente(p_cliente_id uuid, p_solo_admin boolean default false)
returns public.clientes language plpgsql stable security definer set search_path = '' as $$
declare c public.clientes;
begin
  select * into c from public.clientes where id = p_cliente_id;
  if not found then
    raise exception 'El cliente no existe.' using errcode = 'P0002';
  end if;
  if (select private.es_rol('administrador'))
     and ((select private.es_admin_global()) or c.sucursal_id = (select private.mi_sucursal())) then
    return c;
  end if;
  if not p_solo_admin and (select private.es_rol('vendedor')) and c.vendedor_id = (select auth.uid())
     and c.sucursal_id = (select private.mi_sucursal()) then
    return c;
  end if;
  raise exception 'No tienes permisos sobre este cliente.' using errcode = '42501';
end $$;
revoke execute on function private.exigir_gestion_cliente(uuid, boolean) from public, anon, authenticated;

create function private.normalizar_rut(p_rut text)
returns text language sql immutable set search_path = '' as $$
  select nullif(upper(regexp_replace(coalesce(p_rut, ''), '[^0-9kK-]', '', 'g')), '');
$$;

create function public.actualizar_cliente(
  p_cliente_id uuid, p_nombre text, p_direccion text, p_telefono text, p_numero_local text, p_tipo text,
  p_rut text, p_nombre_local text, p_nombre_dueno text, p_latitud numeric, p_longitud numeric,
  p_dias_visita text[], p_bidones_en_cliente integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.exigir_gestion_cliente(p_cliente_id);
  if length(btrim(coalesce(p_nombre, ''))) not between 1 and 120
     or length(btrim(coalesce(p_direccion, ''))) not between 1 and 200 then
    raise exception 'Nombre y dirección son obligatorios.' using errcode = '22023';
  end if;
  update public.clientes set
    nombre = btrim(p_nombre), direccion = btrim(p_direccion),
    telefono = nullif(btrim(coalesce(p_telefono, '')), ''), numero_local = nullif(btrim(coalesce(p_numero_local, '')), ''),
    tipo = p_tipo, rut = private.normalizar_rut(p_rut),
    nombre_local = nullif(btrim(coalesce(p_nombre_local, '')), ''), nombre_dueno = nullif(btrim(coalesce(p_nombre_dueno, '')), ''),
    latitud = p_latitud, longitud = p_longitud, dias_visita = coalesce(p_dias_visita, '{}'),
    bidones_en_cliente = coalesce(p_bidones_en_cliente, 0)
  where id = p_cliente_id;
exception
  when check_violation then raise exception 'Revisa el RUT, la ubicación, los días de visita y los bidones.' using errcode = '22023';
  when unique_violation then raise exception 'Ya hay un cliente con ese RUT en la sucursal.' using errcode = '23505';
end $$;

create function public.registrar_comodato(p_cliente_id uuid, p_descripcion text, p_cantidad integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c public.clientes; v_id uuid;
begin
  c := private.exigir_gestion_cliente(p_cliente_id);
  if length(btrim(coalesce(p_descripcion, ''))) not between 2 and 120 or coalesce(p_cantidad, 0) not between 1 and 1000 then
    raise exception 'Indica qué se entrega (2 a 120 caracteres) y una cantidad entre 1 y 1.000.' using errcode = '22023';
  end if;
  insert into public.comodatos (cliente_id, sucursal_id, descripcion, cantidad, entregado_por)
  values (c.id, c.sucursal_id, btrim(p_descripcion), p_cantidad, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create function public.retirar_comodato(p_comodato_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_cliente uuid;
begin
  select cliente_id into v_cliente from public.comodatos where id = p_comodato_id and retirado_en is null for update;
  if not found then
    raise exception 'El bien no existe o ya fue retirado.' using errcode = 'P0002';
  end if;
  perform private.exigir_gestion_cliente(v_cliente, true);
  if length(btrim(coalesce(p_motivo, ''))) not between 3 and 300 then
    raise exception 'Indica el motivo del retiro (3 a 300 caracteres).' using errcode = '22023';
  end if;
  update public.comodatos set retirado_en = now(), retirado_por = auth.uid(), motivo_retiro = btrim(p_motivo)
   where id = p_comodato_id;
end $$;

-- Reparte los clientes entre los vendedores de destino en orden (uno a uno, en ronda). Con un
-- solo destino es una reasignación simple; con varios, el reparto de la cartera de quien se va.
create function public.reasignar_clientes(p_cliente_ids uuid[], p_vendedores uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
  v_destinos uuid[];
  v_sucursal uuid;
  v_i integer := 0;
  v_id uuid;
begin
  select array_agg(distinct x) into v_ids from unnest(p_cliente_ids) x where x is not null;
  select array_agg(x order by o) into v_destinos
    from (select distinct on (x) x, o from unnest(p_vendedores) with ordinality t(x, o) where x is not null order by x, o) d;
  if coalesce(cardinality(v_ids), 0) = 0 or coalesce(cardinality(v_destinos), 0) = 0 then
    raise exception 'Elige al menos un cliente y un vendedor de destino.' using errcode = '22023';
  end if;
  if cardinality(v_ids) > 1000 then
    raise exception 'Reasigna como máximo 1.000 clientes a la vez.' using errcode = '22023';
  end if;
  foreach v_id in array v_ids loop
    perform private.exigir_gestion_cliente(v_id, true);
  end loop;
  select min(sucursal_id::text)::uuid into v_sucursal from public.clientes where id = any (v_ids)
   having count(distinct sucursal_id) = 1;
  if v_sucursal is null then
    raise exception 'Reasigna clientes de una sola sucursal a la vez.' using errcode = '22023';
  end if;
  if (select count(*) from public.perfiles where id = any (v_destinos) and rol = 'vendedor' and activo
        and sucursal_id = v_sucursal) <> cardinality(v_destinos) then
    raise exception 'Los vendedores de destino deben estar activos en la sucursal del cliente.' using errcode = '22023';
  end if;
  for v_id in select c.id from public.clientes c where c.id = any (v_ids) order by c.nombre, c.id loop
    update public.clientes set vendedor_id = v_destinos[1 + (v_i % cardinality(v_destinos))] where id = v_id;
    v_i := v_i + 1;
  end loop;
  return v_i;
end $$;

-- Carga inicial de la cartera en papel: todo o nada, máximo 500 filas, a un vendedor.
create function public.importar_clientes(p_vendedor_id uuid, p_filas jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_sucursal uuid;
  v_fila jsonb;
  v_n integer := 0;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración importa clientes.' using errcode = '42501';
  end if;
  select sucursal_id into v_sucursal from public.perfiles
   where id = p_vendedor_id and rol = 'vendedor' and activo;
  if v_sucursal is null then
    raise exception 'Elige un vendedor activo.' using errcode = '22023';
  end if;
  if not ((select private.es_admin_global()) or v_sucursal = (select private.mi_sucursal())) then
    raise exception 'Solo puedes importar clientes de tu sucursal.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) not between 1 and 500 then
    raise exception 'Envía entre 1 y 500 clientes.' using errcode = '22023';
  end if;
  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_n := v_n + 1;
    if length(btrim(coalesce(v_fila->>'nombre', ''))) not between 1 and 120
       or length(btrim(coalesce(v_fila->>'direccion', ''))) not between 1 and 200 then
      raise exception 'Fila %: revisa nombre, dirección, tipo, RUT y bidones.', v_n using errcode = '22023';
    end if;
    begin
      insert into public.clientes (sucursal_id, vendedor_id, nombre, direccion, telefono, tipo, rut,
        nombre_local, nombre_dueno, bidones_en_cliente, creado_por, activo)
      values (v_sucursal, p_vendedor_id, btrim(v_fila->>'nombre'), btrim(v_fila->>'direccion'),
        nullif(btrim(coalesce(v_fila->>'telefono', '')), ''), coalesce(nullif(btrim(coalesce(v_fila->>'tipo', '')), ''), 'minorista'),
        private.normalizar_rut(v_fila->>'rut'), nullif(btrim(coalesce(v_fila->>'nombre_local', '')), ''),
        nullif(btrim(coalesce(v_fila->>'nombre_dueno', '')), ''), coalesce(nullif(v_fila->>'bidones', '')::integer, 0),
        auth.uid(), true);
    exception
      when not_null_violation or check_violation or invalid_text_representation then
        raise exception 'Fila %: revisa nombre, dirección, tipo, RUT y bidones.', v_n using errcode = '22023';
      when unique_violation then
        raise exception 'Fila %: ya hay un cliente con ese RUT en la sucursal.', v_n using errcode = '23505';
    end;
  end loop;
  return v_n;
end $$;

revoke execute on function public.actualizar_cliente(uuid, text, text, text, text, text, text, text, text, numeric, numeric, text[], integer),
  public.registrar_comodato(uuid, text, integer), public.retirar_comodato(uuid, text),
  public.reasignar_clientes(uuid[], uuid[]), public.importar_clientes(uuid, jsonb) from public, anon;
grant execute on function public.actualizar_cliente(uuid, text, text, text, text, text, text, text, text, numeric, numeric, text[], integer),
  public.registrar_comodato(uuid, text, integer), public.retirar_comodato(uuid, text),
  public.reasignar_clientes(uuid[], uuid[]), public.importar_clientes(uuid, jsonb) to authenticated, service_role;
