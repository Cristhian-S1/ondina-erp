import { afterEach, describe, expect, it, vi } from 'vitest'
import { encolarVenta, esFalloDeRed, leerCola, marcarErrorVenta, quitarVenta } from './colaVentas'

const venta = (clave: string) => ({
  clave, creadaEn: '2026-12-17T12:00:00Z',
  args: { p_cliente_id: 'c1', p_metodo_pago: 'efectivo' as const, p_detalles: [], p_descuento: 0, p_observaciones: undefined, p_tipo_documento: undefined, p_folio_documento: undefined },
})

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('#145 · cola de ventas sin señal', () => {
  it('guarda por usuario, no duplica la clave y quita al enviar', () => {
    encolarVenta('u1', venta('k1'))
    encolarVenta('u1', venta('k1'))
    encolarVenta('u1', venta('k2'))
    expect(leerCola('u1').map((v) => v.clave)).toEqual(['k1', 'k2'])
    expect(leerCola('u2')).toEqual([])
    marcarErrorVenta('u1', 'k2', 'Sin stock')
    expect(leerCola('u1')[1].error).toBe('Sin stock')
    quitarVenta('u1', 'k1')
    quitarVenta('u1', 'k2')
    expect(localStorage.getItem('ondina:cola-ventas:u1')).toBeNull()
  })

  it('distingue fallo de red de un rechazo de negocio', () => {
    expect(esFalloDeRed('TypeError: Failed to fetch')).toBe(true)
    expect(esFalloDeRed('Stock insuficiente en tu carga.')).toBe(false)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(esFalloDeRed('cualquier cosa')).toBe(true)
  })
})
