-- HU-13 (#61): administrators cancel a dispatch or a production entry of the day with a reason.
-- The existing triggers compensate stock, load and containers (trg_despacho_anular,
-- trg_produccion_anular) and fn_auditoria_simple records ANULACION with ondina.motivo.
-- When later movements already used the goods, a balance would go negative: the balance
-- guard aborts the transaction and the caller gets an explanation instead.

create function private.validar_anulacion(p_motivo text, p_sucursal_id uuid, p_creado_en timestamptz,
  p_anulado boolean, p_que text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_motivo text := btrim(coalesce(p_motivo, ''));
begin
  if not private.es_rol('administrador') then
    raise exception 'Solo administración puede anular %.', p_que using errcode = '42501';
  end if;
  if char_length(v_motivo) not between 5 and 300 then
    raise exception 'Indica el motivo de la anulación (entre 5 y 300 caracteres).' using errcode = '22023';
  end if;
  if p_sucursal_id is null or not (private.es_admin_global() or p_sucursal_id = private.mi_sucursal()) then
    raise exception 'El registro no existe o no pertenece a tu sucursal.' using errcode = 'P0002';
  end if;
  if p_anulado then raise exception 'El registro ya estaba anulado.' using errcode = '22023'; end if;
  if (p_creado_en at time zone 'America/Santiago')::date <> (now() at time zone 'America/Santiago')::date then
    raise exception 'Solo se pueden anular registros del día. Para días anteriores corrige con un ajuste de bodega.' using errcode = '22023';
  end if;
  return v_motivo;
end $$;

create function public.anular_despacho(p_despacho_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  select id, sucursal_id, anulado, creado_en into v from public.despachos where id = p_despacho_id for update;
  perform set_config('ondina.motivo', private.validar_anulacion(p_motivo, v.sucursal_id, v.creado_en, v.anulado, 'despachos'), true);
  update public.despachos set anulado = true where id = p_despacho_id;
exception when check_violation or raise_exception then
  -- Balance guards raise P0001 'Stock o carga insuficiente…' before the CHECK constraint fires.
  if sqlstate = '23514' or sqlerrm like 'Stock o carga insuficiente%' then
    raise exception 'Parte de este despacho ya se vendió o se registró como merma. Anula primero esas ventas o mermas, o registra la devolución de lo que queda.' using errcode = '22023';
  end if;
  raise;
end $$;

create function public.anular_produccion(p_produccion_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  select id, sucursal_id, anulado, creado_en into v from public.producciones where id = p_produccion_id for update;
  perform set_config('ondina.motivo', private.validar_anulacion(p_motivo, v.sucursal_id, v.creado_en, v.anulado, 'producciones'), true);
  update public.producciones set anulado = true where id = p_produccion_id;
exception when check_violation or raise_exception then
  -- Balance guards raise P0001 'Stock o carga insuficiente…' before the CHECK constraint fires.
  if sqlstate = '23514' or sqlerrm like 'Stock o carga insuficiente%' then
    raise exception 'Esa producción ya salió de bodega (despacho o merma). Anula primero esos movimientos para no dejar stock negativo.' using errcode = '22023';
  end if;
  raise;
end $$;

revoke execute on function public.anular_despacho(uuid, text), public.anular_produccion(uuid, text) from public, anon;
grant execute on function public.anular_despacho(uuid, text), public.anular_produccion(uuid, text) to authenticated, service_role;
revoke execute on function private.validar_anulacion(text, uuid, timestamptz, boolean, text) from public, anon, authenticated;
