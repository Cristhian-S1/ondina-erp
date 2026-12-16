import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders, makePerfil } from '@/test/render'
import Pedidos from './Pedidos'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/domains/ventas/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/domains/ventas/api')>()),
  obtenerPedidos: vi.fn(),
  registrarPedido: vi.fn(),
  cerrarPedido: vi.fn(),
  obtenerClientesRuta: vi.fn(),
  obtenerVendedoresSucursal: vi.fn(),
}))
import * as api from '@/domains/ventas/api'

const VENDEDOR = makePerfil({ id: 'vendedor-1', rol: 'vendedor', sucursal_id: 'suc-1' })
const PEDIDO: api.Pedido = {
  id: 'ped-1', canal: 'whatsapp', detalle: '3 bidones 20 L', estado: 'pendiente', motivo_cierre: null,
  creado_en: '2026-12-16T13:00:00Z', cerrado_en: null,
  cliente: { nombre: 'Doña María', direccion: 'Calle 1', telefono: null }, vendedor: { nombres: 'Diego', apellidos: 'Rojas' },
}

beforeEach(() => {
  vi.mocked(api.obtenerPedidos).mockResolvedValue([PEDIDO])
  vi.mocked(api.registrarPedido).mockReset().mockResolvedValue()
  vi.mocked(api.cerrarPedido).mockReset().mockResolvedValue()
  vi.mocked(api.obtenerClientesRuta).mockResolvedValue([
    { id: 'c1', nombre: 'Doña María', telefono: null, direccion: 'Calle 1', numero_local: null, tipo: 'minorista', activo: true, creado_en: '2026-01-01T00:00:00Z' },
  ])
})

it('#143 · el vendedor registra un pedido de su cliente', async () => {
  renderWithProviders(<Pedidos />, { perfil: VENDEDOR })
  await screen.findByRole('option', { name: 'Doña María' })
  fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'c1' } })
  fireEvent.change(screen.getByLabelText('Canal'), { target: { value: 'whatsapp' } })
  fireEvent.change(screen.getByLabelText('Pedido'), { target: { value: '2 hielos 3 kg' } })
  fireEvent.click(screen.getByRole('button', { name: 'Registrar pedido' }))
  await waitFor(() => expect(api.registrarPedido).toHaveBeenCalledWith('c1', 'whatsapp', '2 hielos 3 kg', undefined))
})

it('#143 · marca entregado y cancelar exige motivo', async () => {
  renderWithProviders(<Pedidos />, { perfil: VENDEDOR })
  fireEvent.click(await screen.findByRole('button', { name: 'Marcar entregado' }))
  await waitFor(() => expect(api.cerrarPedido).toHaveBeenCalledWith('ped-1', true, undefined))
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
  const confirmar = screen.getAllByRole('button', { name: 'Cancelar pedido' }).at(-1)!
  expect(confirmar).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Ya compró en otro lado' } })
  fireEvent.click(confirmar)
  await waitFor(() => expect(api.cerrarPedido).toHaveBeenCalledWith('ped-1', false, 'Ya compró en otro lado'))
})
