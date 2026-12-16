-- HU-10 (#58) / #126: user administration.
-- The admin-usuarios Edge Function creates Auth accounts and changes passwords/bans with the
-- service key; every authorization rule lives here, and the function calls these RPCs with
-- the caller's own JWT before and after touching Auth.

create trigger auditoria_b3 after insert or update or delete on public.perfiles
 for each row execute function public.fn_auditoria_simple();

-- A branch administrator manages non-administrator users of their own branch; the global
-- administrator manages everyone.
create function private.exigir_gestion_usuario(p_sucursal_id uuid, p_rol text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.es_rol('administrador') then
    raise exception 'Solo administración puede gestionar usuarios.' using errcode = '42501';
  end if;
  if private.es_admin_global() then return; end if;
  if p_rol = 'administrador' then
    raise exception 'Solo la administración general puede gestionar administradores.' using errcode = '42501';
  end if;
  if p_sucursal_id is distinct from private.mi_sucursal() then
    raise exception 'Solo puedes gestionar usuarios de tu sucursal.' using errcode = '42501';
  end if;
end $$;

create function private.validar_datos_usuario(p_nombres text, p_apellidos text, p_rut text,
  p_telefono text, p_rol text, p_sucursal_id uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if length(btrim(coalesce(p_nombres, ''))) not between 1 and 80
     or length(btrim(coalesce(p_apellidos, ''))) not between 1 and 80 then
    raise exception 'Nombres y apellidos son obligatorios (máximo 80 caracteres).' using errcode = '22023';
  end if;
  if length(coalesce(p_rut, '')) > 20 or length(coalesce(p_telefono, '')) > 20 then
    raise exception 'RUT y teléfono admiten hasta 20 caracteres.' using errcode = '22023';
  end if;
  if p_rol is null or p_rol not in ('vendedor', 'bodega', 'produccion', 'administrador') then
    raise exception 'Rol no válido.' using errcode = '22023';
  end if;
  if p_sucursal_id is null and p_rol <> 'administrador' then
    raise exception 'Elige una sucursal.' using errcode = '22023';
  end if;
  if p_sucursal_id is not null and not exists (select 1 from public.sucursales where id = p_sucursal_id and activa) then
    raise exception 'La sucursal no existe o está inactiva.' using errcode = '22023';
  end if;
end $$;

create function private.exigir_otro_admin_global(p_id uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.perfiles where id = p_id and rol = 'administrador' and sucursal_id is null and activo)
     and not exists (select 1 from public.perfiles where id <> p_id and rol = 'administrador' and sucursal_id is null and activo) then
    raise exception 'Debe quedar al menos un administrador general activo.' using errcode = '22023';
  end if;
end $$;

-- Users the caller may manage, with the login email (needed while accounts use generic emails).
create function public.listar_usuarios(p_sucursal_id uuid default null)
returns table (id uuid, email text, nombres text, apellidos text, rut text, telefono text,
  rol text, sucursal_id uuid, activo boolean, creado_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.es_rol('administrador') then
    raise exception 'Solo administración puede gestionar usuarios.' using errcode = '42501';
  end if;
  -- shortcut: returns every matching user (a few dozen); page it if branches grow past hundreds.
  return query
    select p.id, u.email::text, p.nombres, p.apellidos, p.rut, p.telefono, p.rol, p.sucursal_id, p.activo, p.creado_en
    from public.perfiles p join auth.users u on u.id = p.id
    where (private.es_admin_global() and (p_sucursal_id is null or p.sucursal_id = p_sucursal_id))
       or (not private.es_admin_global() and p.sucursal_id = private.mi_sucursal() and p.rol <> 'administrador')
    order by p.activo desc, p.rol, p.nombres, p.apellidos;
end $$;

-- Step 1 of account creation: rejects the request before the Edge Function touches Auth.
create function public.preparar_alta_usuario(p_nombres text, p_apellidos text, p_rut text,
  p_telefono text, p_rol text, p_sucursal_id uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_gestion_usuario(p_sucursal_id, p_rol);
  perform private.validar_datos_usuario(p_nombres, p_apellidos, p_rut, p_telefono, p_rol, p_sucursal_id);
end $$;

-- Step 2: the profile for the Auth account the Edge Function has just created.
create function public.registrar_perfil_usuario(p_id uuid, p_nombres text, p_apellidos text,
  p_rut text, p_telefono text, p_rol text, p_sucursal_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  perform public.preparar_alta_usuario(p_nombres, p_apellidos, p_rut, p_telefono, p_rol, p_sucursal_id);
  -- Only a fresh account without a profile can be claimed.
  if not exists (select 1 from auth.users where id = p_id and created_at > now() - interval '15 minutes')
     or exists (select 1 from public.perfiles where id = p_id) then
    raise exception 'La cuenta no está disponible para registrar.' using errcode = '22023';
  end if;
  insert into public.perfiles (id, sucursal_id, nombres, apellidos, rut, telefono, rol)
  values (p_id, p_sucursal_id, btrim(p_nombres), btrim(p_apellidos),
    nullif(btrim(p_rut), ''), nullif(btrim(p_telefono), ''), p_rol);
  return p_id;
end $$;

create function public.actualizar_usuario(p_id uuid, p_nombres text, p_apellidos text,
  p_rut text, p_telefono text, p_rol text, p_sucursal_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.perfiles;
begin
  select * into v from public.perfiles where id = p_id;
  if not found then raise exception 'Usuario no encontrado.' using errcode = 'P0002'; end if;
  perform private.exigir_gestion_usuario(v.sucursal_id, v.rol);
  perform private.exigir_gestion_usuario(p_sucursal_id, p_rol);
  perform private.validar_datos_usuario(p_nombres, p_apellidos, p_rut, p_telefono, p_rol, p_sucursal_id);
  if p_id = auth.uid() and (p_rol <> v.rol or p_sucursal_id is distinct from v.sucursal_id) then
    raise exception 'No puedes cambiar tu propio rol ni tu sucursal.' using errcode = '22023';
  end if;
  if p_rol <> 'administrador' or p_sucursal_id is not null then
    perform private.exigir_otro_admin_global(p_id);
  end if;
  update public.perfiles set nombres = btrim(p_nombres), apellidos = btrim(p_apellidos),
    rut = nullif(btrim(p_rut), ''), telefono = nullif(btrim(p_telefono), ''), rol = p_rol, sucursal_id = p_sucursal_id
  where id = p_id;
exception when foreign_key_violation then
  raise exception 'Este usuario ya tiene registros en su sucursal. Desactívalo y crea una cuenta nueva en la otra sucursal.' using errcode = '22023';
end $$;

-- Deactivation cuts data access at once (every policy checks an active profile); the Edge
-- Function also bans the Auth account so it cannot sign in or refresh its session.
create function public.cambiar_estado_usuario(p_id uuid, p_activo boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.perfiles;
begin
  select * into v from public.perfiles where id = p_id;
  if not found then raise exception 'Usuario no encontrado.' using errcode = 'P0002'; end if;
  perform private.exigir_gestion_usuario(v.sucursal_id, v.rol);
  if p_activo is null then raise exception 'Estado no válido.' using errcode = '22023'; end if;
  if p_id = auth.uid() and not p_activo then
    raise exception 'No puedes desactivar tu propia cuenta.' using errcode = '22023';
  end if;
  if not p_activo then perform private.exigir_otro_admin_global(p_id); end if;
  update public.perfiles set activo = p_activo where id = p_id;
end $$;

-- Authorizes a password reset and leaves it in the audit trail (Auth itself is not audited).
create function public.autorizar_cambio_password(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.perfiles;
begin
  select * into v from public.perfiles where id = p_id;
  if not found then raise exception 'Usuario no encontrado.' using errcode = 'P0002'; end if;
  perform private.exigir_gestion_usuario(v.sucursal_id, v.rol);
  insert into public.auditoria (tabla, registro_id, accion, usuario_id, motivo)
  values ('perfiles', p_id, 'UPDATE', auth.uid(), 'Contraseña restablecida por administración');
end $$;

revoke execute on function public.listar_usuarios(uuid), public.preparar_alta_usuario(text, text, text, text, text, uuid),
  public.registrar_perfil_usuario(uuid, text, text, text, text, text, uuid),
  public.actualizar_usuario(uuid, text, text, text, text, text, uuid),
  public.cambiar_estado_usuario(uuid, boolean), public.autorizar_cambio_password(uuid) from public, anon;
grant execute on function public.listar_usuarios(uuid), public.preparar_alta_usuario(text, text, text, text, text, uuid),
  public.registrar_perfil_usuario(uuid, text, text, text, text, text, uuid),
  public.actualizar_usuario(uuid, text, text, text, text, text, uuid),
  public.cambiar_estado_usuario(uuid, boolean), public.autorizar_cambio_password(uuid) to authenticated, service_role;
revoke execute on function private.exigir_gestion_usuario(uuid, text), private.validar_datos_usuario(text, text, text, text, text, uuid),
  private.exigir_otro_admin_global(uuid) from public, anon, authenticated;
