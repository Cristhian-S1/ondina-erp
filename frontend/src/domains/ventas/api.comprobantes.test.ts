import { beforeEach, expect, it, vi } from 'vitest'
import { subirComprobanteGasto, TOPE_COMPROBANTES_DIA } from './api'

const storage = vi.hoisted(() => ({ upload: vi.fn(), list: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { storage: { from: () => storage } } }))
beforeEach(() => vi.resetAllMocks())

const ruta = 'suc/vendedor/gasto.jpg'
const foto = new File(['x'], 'boleta.jpg', { type: 'image/jpeg' })
const objetos = (n: number, fecha: string) => Array.from({ length: n }, (_, i) => ({ name: `${i}.jpg`, created_at: fecha }))

it('uploads the receipt into its path', async () => {
  storage.upload.mockResolvedValue({ error: null })
  await expect(subirComprobanteGasto(ruta, foto)).resolves.toEqual({ error: null })
  expect(storage.upload).toHaveBeenCalledWith(ruta, foto, { contentType: 'image/jpeg', upsert: false })
})
it('explains the daily cap when today already has the maximum of receipts', async () => {
  storage.upload.mockResolvedValue({ error: { message: 'new row violates row-level security policy' } })
  storage.list.mockResolvedValue({ data: objetos(TOPE_COMPROBANTES_DIA, new Date().toISOString()), error: null })
  const { error } = await subirComprobanteGasto(ruta, foto)
  expect(error).toContain('máximo de 30 fotos')
  expect(storage.list).toHaveBeenCalledWith('suc/vendedor', expect.objectContaining({ limit: 100 }))
})
it('keeps the generic message when the cap is not reached', async () => {
  storage.upload.mockResolvedValue({ error: { message: 'network' } })
  storage.list.mockResolvedValue({ data: objetos(TOPE_COMPROBANTES_DIA, '2020-01-01T12:00:00Z'), error: null })
  const { error } = await subirComprobanteGasto(ruta, foto)
  expect(error).toContain('Revisa tu conexión')
})
