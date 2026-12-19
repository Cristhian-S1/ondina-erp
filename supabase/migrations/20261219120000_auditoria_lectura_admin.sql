-- The audit screen reads public.auditoria directly. RLS (auditoria_select_b2) already limits rows to
-- administrators in scope; the 2026-10-13 hardening revoked the table grant, so restore SELECT only.
grant select on public.auditoria to authenticated;
