-- #146: rol "dueno" de solo lectura. Ve todas las sucursales (sin sucursal asignada) y los
-- reportes, pero no escribe: todas las políticas de escritura y RPC exigen otros roles.
-- La ubicación GPS de los vendedores queda fuera por privacidad.

alter table public.perfiles drop constraint perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol = any (array['vendedor', 'bodega', 'produccion', 'administrador', 'dueno']));

-- Política de lectura adicional (permisiva: se suma con OR a las existentes).
do $$
declare t text;
begin
  foreach t in array array['carga_vendedor', 'clientes', 'despacho_detalles', 'despacho_envases', 'despachos',
    'devoluciones_envases', 'devoluciones_productos', 'gastos_extras', 'incidencias_produccion', 'mermas',
    'pedidos', 'perfiles', 'producciones', 'stock_bodega', 'stock_envases', 'sucursales', 'venta_detalles',
    'ventas', 'visitas_sin_compra']
  loop
    execute format('create policy %I on public.%I for select to authenticated using ((select private.es_rol(''dueno'')))',
      t || '_select_dueno', t);
  end loop;
end $$;

-- Reportes y seguimiento de clientes: el dueño entra como la administración general.
-- Se parchea solo la guarda de rol de cada función; create or replace conserva sus grants.
do $$
declare
  v_def text;
  v_nueva text;
  v_cambio record;
begin
  for v_cambio in
    select * from (values
      ('public.reporte_ventas(date,date,text,uuid,uuid,uuid)',
       $a$if not (select private.es_rol('administrador')) then$a$,
       $a$if not ((select private.es_rol('administrador')) or (select private.es_rol('dueno'))) then$a$),
      ('public.clientes_seguimiento(uuid)',
       $a$if not (select private.es_rol('administrador')) then$a$,
       $a$if not ((select private.es_rol('administrador')) or (select private.es_rol('dueno'))) then$a$),
      ('public.clientes_seguimiento(uuid)',
       $a$v_global boolean := (select private.es_admin_global());$a$,
       $a$v_global boolean := (select private.es_admin_global()) or (select private.es_rol('dueno'));$a$),
      -- Alta de usuarios: el dueño no tiene sucursal y solo la administración general lo gestiona.
      ('private.validar_datos_usuario(text,text,text,text,text,uuid)',
       $a$p_rol not in ('vendedor', 'bodega', 'produccion', 'administrador')$a$,
       $a$p_rol not in ('vendedor', 'bodega', 'produccion', 'administrador', 'dueno')$a$),
      ('private.validar_datos_usuario(text,text,text,text,text,uuid)',
       $a$p_sucursal_id is null and p_rol <> 'administrador'$a$,
       $a$p_sucursal_id is null and p_rol not in ('administrador', 'dueno')$a$),
      ('private.validar_datos_usuario(text,text,text,text,text,uuid)',
       $a$  if p_sucursal_id is not null and not exists$a$,
       $a$  if p_sucursal_id is not null and p_rol = 'dueno' then
    raise exception 'El dueño ve todas las sucursales: deja la sucursal vacía.' using errcode = '22023';
  end if;
  if p_sucursal_id is not null and not exists$a$),
      ('private.exigir_gestion_usuario(uuid,text)',
       $a$if p_rol = 'administrador' then$a$,
       $a$if p_rol in ('administrador', 'dueno') then$a$)
    ) as c(fn, viejo, nuevo)
  loop
    v_def := pg_get_functiondef(v_cambio.fn::regprocedure);
    v_nueva := replace(v_def, v_cambio.viejo, v_cambio.nuevo);
    if v_nueva = v_def then
      raise exception 'No se encontró la guarda a cambiar en %', v_cambio.fn;
    end if;
    execute v_nueva;
  end loop;
end $$;
