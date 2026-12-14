import { afterEach, describe, expect, it, vi } from 'vitest'
import { compartirComprobante, medidasReducidas, prepararComprobante, rutaComprobante, textoGasto } from './comprobante'

const foto = new File(['x'], 'comprobante.jpg', { type: 'image/jpeg' })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'canShare')
  Reflect.deleteProperty(navigator, 'share')
})

describe('comprobante de gasto', () => {
  it('reduces the longest side to 1600 px without enlarging small photos', () => {
    expect(medidasReducidas(4000, 3000)).toEqual({ ancho: 1600, alto: 1200 })
    expect(medidasReducidas(900, 1800)).toEqual({ ancho: 800, alto: 1600 })
    expect(medidasReducidas(800, 600)).toEqual({ ancho: 800, alto: 600 })
  })

  it('builds the storage path validated by the database', () => {
    expect(rutaComprobante('s', 'v', 'g')).toBe('s/v/g.jpg')
  })

  it('rejects files that are not images before processing them', async () => {
    await expect(prepararComprobante(new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }))).rejects.toThrow('foto o imagen')
  })

  it('shares the photo itself when the browser supports file sharing', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { canShare: () => true, share })
    await expect(compartirComprobante(foto, 'Gasto')).resolves.toBe('compartido')
    expect(share).toHaveBeenCalledWith({ files: [foto], text: 'Gasto' })
  })

  it('treats a cancelled share sheet as cancelled, not as an error', async () => {
    Object.assign(navigator, { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')) })
    await expect(compartirComprobante(foto, 'Gasto')).resolves.toBe('cancelado')
  })

  it('falls back to wa.me with the text only when files cannot be shared', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    await expect(compartirComprobante(foto, 'Gasto $1.000')).resolves.toBe('whatsapp')
    expect(open).toHaveBeenCalledWith('https://wa.me/?text=Gasto%20%241.000', '_blank', 'noopener,noreferrer')
  })

  it('summarises the expense for the message', () => {
    expect(textoGasto({ tipo: 'combustible', monto: 15000, motivo: 'Bencina' }, '14-12-2026')).toBe('Gasto combustible de $15.000 · Bencina · 14-12-2026')
  })
})
