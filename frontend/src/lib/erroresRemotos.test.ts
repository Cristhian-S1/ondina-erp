import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const rpc = vi.fn()
vi.mock('./supabase', () => ({ supabase: { auth: { getSession: () => getSession() }, rpc: (...a: unknown[]) => rpc(...a) } }))

import { enviarErrorSupabase } from './erroresRemotos'

const evento = { operacionId: 'a0000000-0000-4000-8000-000000000001', version: 'abc1234', entorno: 'production', operacion: 'render', tipo: 'TypeError' } as const

beforeEach(() => { getSession.mockReset(); rpc.mockReset().mockResolvedValue({ error: null }) })

describe('#54 · enviarErrorSupabase', () => {
  it('envía solo los metadatos permitidos cuando hay sesión', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 't' } } })
    await enviarErrorSupabase(evento, 'supabase')
    expect(rpc).toHaveBeenCalledWith('registrar_error_frontend', {
      p_operacion_id: evento.operacionId, p_version: 'abc1234', p_entorno: 'production', p_operacion: 'render', p_tipo: 'TypeError',
    })
  })

  it('no envía sin sesión ni con otro destino', async () => {
    getSession.mockResolvedValue({ data: { session: null } })
    await enviarErrorSupabase(evento, 'supabase')
    await enviarErrorSupabase(evento, '/api/errors')
    expect(rpc).not.toHaveBeenCalled()
  })
})
