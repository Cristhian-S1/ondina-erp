-- #142: a seller records a visit where the customer did not buy, with a reason. Feeds the
-- customer follow-up (HU-11/HU-12) and, later, GPS visit confirmation (#64).
create table public.visitas_sin_compra (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id),
  vendedor_id uuid not null references public.perfiles(id),
  sucursal_id uuid not null references public.sucursales(id),
  motivo text not null check (motivo in ('no_estaba', 'tenia_stock', 'cerrado', 'sin_dinero', 'otro')),
  observacion text check (char_length(observacion) <= 200),
  creado_en timestamptz not null default now()
);
create index visitas_sin_compra_cliente_idx on public.visitas_sin_compra (cliente_id, creado_en desc);
create index visitas_sin_compra_sucursal_idx on public.visitas_sin_compra (sucursal_id, creado_en desc);

alter table public.visitas_sin_compra enable row level security;
-- Reads follow the sale scope: sellers see their own visits, administrators their branch.
create policy visitas_sin_compra_select on public.visitas_sin_compra for select to authenticated
  using ((select private.perfil_activo()) and (
    vendedor_id = (select auth.uid())
    or (select private.es_admin_global())
    or ((select private.es_rol('administrador')) and sucursal_id = (select private.mi_sucursal()))
  ));
revoke all on public.visitas_sin_compra from anon, authenticated;
grant select on public.visitas_sin_compra to authenticated;
grant all on public.visitas_sin_compra to service_role;

create trigger auditoria_b3 after insert or update or delete on public.visitas_sin_compra
  for each row execute function public.fn_auditoria_simple();

-- Seller and branch come from the customer, so a seller can only log visits to their own route.
create function public.registrar_visita_sin_compra(p_cliente_id uuid, p_motivo text, p_observacion text default null)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_cliente public.clientes%rowtype;
  v_obs text := nullif(btrim(coalesce(p_observacion, '')), '');
  v_id uuid;
begin
  if not (select private.es_rol('vendedor')) then
    raise exception 'Solo el vendedor registra sus visitas.' using errcode = '42501';
  end if;
  select * into v_cliente from public.clientes where id = p_cliente_id;
  if not found or not v_cliente.activo or v_cliente.vendedor_id <> auth.uid() then
    raise exception 'El cliente no pertenece a tu ruta.' using errcode = 'P0002';
  end if;
  if p_motivo is null or p_motivo not in ('no_estaba', 'tenia_stock', 'cerrado', 'sin_dinero', 'otro') then
    raise exception 'Motivo de visita no válido.' using errcode = '22023';
  end if;
  if p_motivo = 'otro' and v_obs is null then
    raise exception 'Describe el motivo de la visita.' using errcode = '22023';
  end if;
  if char_length(v_obs) > 200 then
    raise exception 'La observación admite hasta 200 caracteres.' using errcode = '22023';
  end if;
  insert into public.visitas_sin_compra (cliente_id, vendedor_id, sucursal_id, motivo, observacion)
  values (v_cliente.id, v_cliente.vendedor_id, v_cliente.sucursal_id, p_motivo, v_obs)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.registrar_visita_sin_compra(uuid, text, text) from public, anon;
grant execute on function public.registrar_visita_sin_compra(uuid, text, text) to authenticated, service_role;

-- HU-12: the follow-up shows visits without purchase next to the last purchase.
drop function public.clientes_seguimiento(uuid);

create function public.clientes_seguimiento(p_sucursal_id uuid default null)
returns table (
  cliente_id uuid, nombre text, sucursal_id uuid, vendedor_id uuid, vendedor text,
  compras bigint, total_comprado numeric, ultima_compra timestamptz,
  dias_sin_comprar integer, dias_configurados integer, inactivo boolean,
  visitas_sin_compra bigint, ultima_visita timestamptz
)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_global boolean := (select private.es_admin_global());
  v_sucursal uuid;
  v_dias integer;
begin
  if not (select private.es_rol('administrador')) then
    raise exception 'Solo administración puede ver el seguimiento de clientes.' using errcode = '42501';
  end if;
  v_sucursal := case when v_global then p_sucursal_id else (select private.mi_sucursal()) end;
  select coalesce((select c.valor::integer from public.configuracion c where c.clave = 'dias_inactividad_cliente'), 7)
    into v_dias;
  return query
  with resumen as (
    select c.id, c.nombre, c.sucursal_id, c.vendedor_id, c.creado_en,
           count(v.id) as compras, coalesce(sum(v.total), 0) as total, max(v.creado_en) as ultima
      from public.clientes c
      left join public.ventas v on v.cliente_id = c.id and not v.anulado
     where c.activo and (v_sucursal is null or c.sucursal_id = v_sucursal)
     group by c.id
  ),
  visitas as (
    select vs.cliente_id, count(*) as visitas, max(vs.creado_en) as ultima
      from public.visitas_sin_compra vs
     where v_sucursal is null or vs.sucursal_id = v_sucursal
     group by vs.cliente_id
  )
  select r.id, r.nombre, r.sucursal_id, r.vendedor_id, btrim(p.nombres || ' ' || p.apellidos),
         r.compras, r.total, r.ultima,
         ((now() at time zone 'America/Santiago')::date - (coalesce(r.ultima, r.creado_en) at time zone 'America/Santiago')::date),
         v_dias,
         ((now() at time zone 'America/Santiago')::date - (coalesce(r.ultima, r.creado_en) at time zone 'America/Santiago')::date) >= v_dias,
         coalesce(vi.visitas, 0), vi.ultima
    from resumen r
    left join public.perfiles p on p.id = r.vendedor_id
    left join visitas vi on vi.cliente_id = r.id
   order by 11 desc, 9 desc, r.nombre;
end;
$$;

revoke all on function public.clientes_seguimiento(uuid) from public, anon;
grant execute on function public.clientes_seguimiento(uuid) to authenticated, service_role;
