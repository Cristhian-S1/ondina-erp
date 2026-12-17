import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../test/render'
import { encolarVenta, leerCola } from '../colaVentas'
import ColaVentasPendientes from './ColaVentasPendientes'
import * as api from '../api'

vi.mock('../api', () => ({ registrarVenta: vi.fn() }))

const args = { p_cliente_id: 'c1', p_metodo_pago: 'efectivo' as const, p_detalles: [], p_descuento: 0, p_observaciones: undefined, p_tipo_documento: undefined, p_folio_documento: undefined }

afterEach(() => { localStorage.clear(); vi.clearAllMocks(); vi.restoreAllMocks() })

describe('#145 · ColaVentasPendientes', () => {
  it('envía las ventas guardadas con su misma clave y las quita al confirmarse', async () => {
    const perfil = { id: 'u1', rol: 'vendedor' as const }
    encolarVenta('u1', { clave: 'k1', args, creadaEn: '2026-12-17T12:00:00Z' })
    vi.mocked(api.registrarVenta).mockResolvedValue({ id: 'venta-1', error: null })
    renderWithProviders(<ColaVentasPendientes />, { perfil: perfil as never })
    await waitFor(() => expect(api.registrarVenta).toHaveBeenCalledWith({ ...args, p_idempotency_key: 'k1' }))
    await waitFor(() => expect(leerCola('u1')).toEqual([]))
    expect(screen.queryByRole('region', { name: 'Ventas sin enviar' })).toBeNull()
  })

  it('sin señal espera, y un rechazo del servidor queda a la vista para descartarlo', async () => {
    const perfil = { id: 'u1', rol: 'vendedor' as const }
    encolarVenta('u1', { clave: 'k1', args, creadaEn: '2026-12-17T12:00:00Z' })
    vi.mocked(api.registrarVenta).mockResolvedValueOnce({ id: null, error: 'Sin conexión', sinConexion: true })
    renderWithProviders(<ColaVentasPendientes />, { perfil: perfil as never })
    expect(await screen.findByText(/1 venta\(s\) guardada\(s\)/)).toBeInTheDocument()
    vi.mocked(api.registrarVenta).mockResolvedValueOnce({ id: null, error: 'Stock insuficiente en tu carga.' })
    await act(async () => { window.dispatchEvent(new Event('online')) })
    expect(await screen.findByText(/rechazada: Stock insuficiente/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(leerCola('u1')).toEqual([])
  })
})
