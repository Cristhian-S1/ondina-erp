-- #143: customers call or message their seller. Ondina records the order and assigns it to a
-- seller of the customer's branch; the seller marks it delivered or cancelled.
create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  sucursal_id uuid not null references public.sucursales(id),
  cliente_id uuid not null references public.clientes(id),
  vendedor_id uuid not null references public.perfiles(id),
  canal text not null check (canal in ('telefono', 'whatsapp', 'presencial')),
  detalle text not null check (char_length(detalle) between 3 and 500),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'entregado', 'cancelado')),
  motivo_cierre text check (char_length(motivo_cierre) <= 300),
  creado_por uuid not null references public.perfiles(id),
  creado_en timestamptz not null default now(),
  cerrado_en timestamptz
);
create index pedidos_vendedor_idx on public.pedidos (vendedor_id, estado, creado_en desc);
create index pedidos_sucursal_idx on public.pedidos (sucursal_id, estado, creado_en desc);

alter table public.pedidos enable row level security;
create policy pedidos_select on public.pedidos for select to authenticated
  using ((select private.perfil_activo()) and (
    vendedor_id = (select auth.uid())
    or (select private.es_admin_global())
    or ((select private.es_rol('administrador')) and sucursal_id = (select private.mi_sucursal()))
  ));
revoke all on public.pedidos from anon, authenticated;
grant select on public.pedidos to authenticated;
grant all on public.pedidos to service_role;

create trigger auditoria_b3 after insert or update or delete on public.pedidos
  for each row execute function public.fn_auditoria_simple();

-- A seller records orders for their own customers; an administrator records them for any
-- customer of their branch (global: any branch) and may assign another active seller of it.
create function public.registrar_pedido(p_cliente_id uuid, p_canal text, p_detalle text, p_vendedor_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_cliente public.clientes%rowtype;
  v_detalle text := btrim(coalesce(p_detalle, ''));
  v_vendedor uuid;
  v_id uuid;
begin
  select * into v_cliente from public.clientes where id = p_cliente_id and activo;
  if not found then
    raise exception 'El cliente no existe o está inactivo.' using errcode = 'P0002';
  end if;
  if (select private.es_rol('vendedor')) then
    if v_cliente.vendedor_id <> auth.uid() or coalesce(p_vendedor_id, auth.uid()) <> auth.uid() then
      raise exception 'Solo puedes registrar pedidos de tus clientes para ti.' using errcode = '42501';
    end if;
  elsif (select private.es_rol('administrador')) then
    if not (select private.es_admin_global()) and v_cliente.sucursal_id is distinct from (select private.mi_sucursal()) then
      raise exception 'El cliente no pertenece a tu sucursal.' using errcode = 'P0002';
    end if;
  else
    raise exception 'Solo vendedores y administración registran pedidos.' using errcode = '42501';
  end if;
  v_vendedor := coalesce(p_vendedor_id, v_cliente.vendedor_id);
  if not exists (select 1 from public.perfiles p where p.id = v_vendedor and p.rol = 'vendedor'
                 and p.activo and p.sucursal_id = v_cliente.sucursal_id) then
    raise exception 'El vendedor asignado debe estar activo en la sucursal del cliente.' using errcode = '22023';
  end if;
  if p_canal is null or p_canal not in ('telefono', 'whatsapp', 'presencial') then
    raise exception 'Canal de pedido no válido.' using errcode = '22023';
  end if;
  if char_length(v_detalle) not between 3 and 500 then
    raise exception 'Describe el pedido (entre 3 y 500 caracteres).' using errcode = '22023';
  end if;
  insert into public.pedidos (sucursal_id, cliente_id, vendedor_id, canal, detalle, creado_por)
  values (v_cliente.sucursal_id, v_cliente.id, v_vendedor, p_canal, v_detalle, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- The assigned seller or the branch administration closes an order; cancelling needs a reason.
create function public.cerrar_pedido(p_pedido_id uuid, p_entregado boolean, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_pedido public.pedidos%rowtype;
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  select * into v_pedido from public.pedidos where id = p_pedido_id for update;
  if not found or not (
    v_pedido.vendedor_id = auth.uid()
    or (select private.es_admin_global())
    or ((select private.es_rol('administrador')) and v_pedido.sucursal_id = (select private.mi_sucursal()))
  ) then
    raise exception 'El pedido no existe o no está a tu cargo.' using errcode = 'P0002';
  end if;
  if v_pedido.estado <> 'pendiente' then
    raise exception 'El pedido ya fue cerrado.' using errcode = '22023';
  end if;
  if p_entregado is null or (not p_entregado and (v_motivo is null or char_length(v_motivo) not between 5 and 300)) then
    raise exception 'Para cancelar un pedido indica el motivo (entre 5 y 300 caracteres).' using errcode = '22023';
  end if;
  update public.pedidos
     set estado = case when p_entregado then 'entregado' else 'cancelado' end,
         motivo_cierre = v_motivo, cerrado_en = now()
   where id = p_pedido_id;
end;
$$;

revoke all on function public.registrar_pedido(uuid, text, text, uuid) from public, anon;
revoke all on function public.cerrar_pedido(uuid, boolean, text) from public, anon;
grant execute on function public.registrar_pedido(uuid, text, text, uuid) to authenticated, service_role;
grant execute on function public.cerrar_pedido(uuid, boolean, text) to authenticated, service_role;
