import { supabase } from './supabase'
import type { EventoError } from './observabilidad'

// #54: con VITE_ERROR_DSN=supabase, envía el evento ya depurado al RPC de Supabase. Sin sesión no se
// envía (anon no ejecuta RPC); los fallos del envío se descartan para no generar más errores.
export async function enviarErrorSupabase(evento: Readonly<EventoError>, dsn: string): Promise<void> {
  if (dsn !== 'supabase') return
  const { data } = await supabase.auth.getSession()
  if (!data.session) return
  await supabase.rpc('registrar_error_frontend', {
    p_operacion_id: evento.operacionId,
    p_version: evento.version,
    p_entorno: evento.entorno,
    p_operacion: evento.operacion,
    p_tipo: evento.tipo,
  })
}
