import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders, makePerfil } from '@/test/render'
import VentasDia from './VentasDia'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/domains/ventas/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/domains/ventas/api')>()),
  obtenerVentasDia: vi.fn(),
  obtenerGastosDia: vi.fn(),
  anularVenta: vi.fn(),
  anularGasto: vi.fn(),
  aplicarDescuentoVenta: vi.fn(),
  revisarGasto: vi.fn(),
}))
import * as api from '@/domains/ventas/api'

const ADMIN = makePerfil({ id: 'admin-1', rol: 'administrador', sucursal_id: 'suc-1' })
const VENTA: api.VentaDia = {
  id: 'venta-1', creado_en: '2026-12-15T13:00:00Z', total: 5000, metodo_pago: 'efectivo', tipo_documento: 'boleta', folio_documento: '123',
  anulado: false, vendedor: { nombres: 'Diego', apellidos: 'Rojas' }, cliente: { nombre: 'Almacén Sol' },
  venta_detalles: [{ cantidad: 2, subtotal: 5000, producto: { nombre: 'Bidón 20 L' } }],
}

beforeEach(() => {
  vi.mocked(api.obtenerVentasDia).mockResolvedValue([VENTA])
  vi.mocked(api.obtenerGastosDia).mockResolvedValue([])
  vi.mocked(api.anularVenta).mockReset().mockResolvedValue()
  vi.mocked(api.aplicarDescuentoVenta).mockReset().mockResolvedValue()
  vi.mocked(api.revisarGasto).mockReset().mockResolvedValue()
})

const GASTO: api.GastoDia = {
  id: 'gasto-1', creado_en: '2026-12-15T14:00:00Z', tipo: 'combustible', monto: 8000, motivo: 'Bencina', anulado: false,
  estado: 'pendiente', motivo_revision: null, vendedor: { nombres: 'Diego', apellidos: 'Rojas' },
}

it('#140 · the administrator applies a discount up to the list total with a reason', async () => {
  renderWithProviders(<VentasDia />, { perfil: ADMIN })
  fireEvent.click(await screen.findByRole('button', { name: 'Aplicar descuento' }))
  fireEvent.change(screen.getByLabelText('Descuento (CLP)'), { target: { value: '6000' } })
  expect(screen.getByText(/Debe estar entre 0 y \$5\.000/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Descuento (CLP)'), { target: { value: '500' } })
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Cliente frecuente' } })
  fireEvent.click(screen.getAllByRole('button', { name: 'Aplicar descuento' }).at(-1)!)
  await waitFor(() => expect(api.aplicarDescuentoVenta).toHaveBeenCalledWith('venta-1', 500, 'Cliente frecuente'))
})

it('#144 · pending expenses can be approved, and a rejection asks for a reason', async () => {
  vi.mocked(api.obtenerGastosDia).mockResolvedValue([GASTO])
  renderWithProviders(<VentasDia />, { perfil: ADMIN })
  expect(await screen.findByText('Pendiente')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
  await waitFor(() => expect(api.revisarGasto).toHaveBeenCalledWith('gasto-1', true, undefined))
  fireEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
  const rechazar = screen.getByRole('button', { name: 'Rechazar gasto' })
  expect(rechazar).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Sin aviso previo' } })
  fireEvent.click(rechazar)
  await waitFor(() => expect(api.revisarGasto).toHaveBeenCalledWith('gasto-1', false, 'Sin aviso previo'))
})

it('shows the impact and requires a reason before cancelling a sale', async () => {
  renderWithProviders(<VentasDia />, { perfil: ADMIN })
  fireEvent.click(await screen.findByRole('button', { name: 'Anular venta' }))
  expect(screen.getByText(/Vuelven a la carga de Diego Rojas: 2 × Bidón 20 L/)).toBeInTheDocument()
  const confirmar = screen.getByRole('button', { name: 'Confirmar anulación' })
  expect(confirmar).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Venta registrada dos veces' } })
  fireEvent.click(confirmar)
  await waitFor(() => expect(api.anularVenta).toHaveBeenCalledWith('venta-1', 'Venta registrada dos veces'))
  expect(api.obtenerVentasDia).toHaveBeenCalledWith('suc-1', undefined)
})

it('shows the database message when the cancellation is rejected', async () => {
  vi.mocked(api.anularVenta).mockRejectedValue(new Error('Solo se pueden anular ventas del día. Para días anteriores corrige con un ajuste de bodega.'))
  renderWithProviders(<VentasDia />, { perfil: ADMIN })
  fireEvent.click(await screen.findByRole('button', { name: 'Anular venta' }))
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Error de digitación' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar anulación' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Solo se pueden anular ventas del día')
})
