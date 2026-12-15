-- HU-07: every new expense must carry its receipt photo.
-- AFTER INSERT so RLS denials (42501) still win over this rule; older rows without a photo are left untouched.
create or replace function private.exigir_comprobante_gasto()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  raise exception 'Adjunta la foto del comprobante para registrar el gasto.' using errcode = '23502';
end;
$$;

revoke execute on function private.exigir_comprobante_gasto() from public, anon, authenticated;

create trigger gastos_comprobante_obligatorio_b7
  after insert on public.gastos_extras
  for each row when (new.comprobante_url is null)
  execute function private.exigir_comprobante_gasto();
