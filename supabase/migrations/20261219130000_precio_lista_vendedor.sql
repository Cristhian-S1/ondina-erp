-- #150: a seller sells at list price. registrar_venta stays as is; this trigger replaces the unit price a
-- seller sends with the catalog price for the customer type (#139), so editing it cannot act as an
-- unauthorized discount. Overriding instead of rejecting keeps offline-queued sales valid after a price
-- change. Administrators keep their price; discounts follow aplicar_descuento_venta (#140).
create or replace function private.precio_lista_vendedor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select private.es_rol('vendedor')) then
    select case c.tipo
             when 'mayorista' then coalesce(p.precio_mayor, p.precio_base)
             when 'departamento' then coalesce(p.precio_departamento, p.precio_base)
             else p.precio_base
           end
      into new.precio_unitario
      from public.ventas v
      join public.clientes c on c.id = v.cliente_id
      join public.productos p on p.id = new.producto_id
     where v.id = new.venta_id;
    if new.precio_unitario is null then
      raise exception 'No se encontró el precio de lista del producto.' using errcode = 'P0002';
    end if;
  end if;
  return new;
end;
$$;

create trigger venta_detalle_precio_lista before insert on public.venta_detalles
  for each row execute function private.precio_lista_vendedor();

revoke all on function private.precio_lista_vendedor() from public, anon, authenticated;
