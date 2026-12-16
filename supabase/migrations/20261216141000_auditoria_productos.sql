-- HU-17: catalog changes are audited like commission rules and settings (issue #65).
create trigger auditoria_b3 after insert or update or delete on public.productos
  for each row execute function public.fn_auditoria_simple();
