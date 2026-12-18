import { afterEach, describe, expect, it, vi } from 'vitest'
import { descartarCola, encolarVenta, esFalloDeRed, leerCola, leerVencidas, marcarErrorVenta, olvidarVencidas, purgarVencidas, quitarVenta } from './colaVentas'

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

describe('#172 · caducidad y descarte de la cola', () => {
  const ahora = Date.parse('2026-12-17T12:00:00Z')
  const conFecha = (clave: string, creadaEn: string) => ({ ...venta(clave), creadaEn })

  it('quita las ventas de más de 7 días, cuenta el aviso y conserva las vigentes', () => {
    encolarVenta('u1', conFecha('vieja', '2026-12-09T11:59:00Z'))
    encolarVenta('u1', conFecha('limite', '2026-12-10T12:00:00Z'))
    encolarVenta('u1', conFecha('rota', 'no-es-fecha'))
    encolarVenta('u1', conFecha('nueva', '2026-12-17T08:00:00Z'))
    expect(purgarVencidas('u1', ahora)).toBe(2)
    expect(leerCola('u1').map((v) => v.clave)).toEqual(['limite', 'nueva'])
    expect(leerVencidas('u1')).toBe(2)
    expect(purgarVencidas('u1', ahora)).toBe(0)
    expect(leerVencidas('u1')).toBe(2)
    olvidarVencidas('u1')
    expect(leerVencidas('u1')).toBe(0)
  })

  it('descartar borra la cola y el aviso solo de ese perfil', () => {
    encolarVenta('u1', venta('k1'))
    encolarVenta('u2', venta('k2'))
    localStorage.setItem('ondina:cola-ventas-vencidas:u1', '3')
    descartarCola('u1')
    expect(leerCola('u1')).toEqual([])
    expect(leerVencidas('u1')).toBe(0)
    expect(leerCola('u2').map((v) => v.clave)).toEqual(['k2'])
  })
})
