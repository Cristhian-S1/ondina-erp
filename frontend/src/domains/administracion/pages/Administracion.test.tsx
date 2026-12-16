import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders, makePerfil } from '@/test/render'
import Administracion from './Administracion'
import Reportes from './Reportes'
import SeguimientoClientes from './SeguimientoClientes'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/lib/catalog', () => ({
  obtenerProductos: vi.fn(),
  obtenerTiposEmpaque: vi.fn(),
  obtenerSucursales: vi.fn(),
}))
vi.mock('@/domains/administracion/api', () => ({
  obtenerReporte: vi.fn(),
  obtenerVendedores: vi.fn(),
  obtenerSeguimientoClientes: vi.fn(),
  HISTORIAL_PAGINA: 50,
  obtenerHistorialCliente: vi.fn(),
  configurarDiasInactividad: vi.fn(),
  guardarProducto: vi.fn(),
  obtenerReglasComision: vi.fn(),
  nuevaReglaComision: vi.fn(),
}))
import * as catalogo from '@/lib/catalog'
import * as api from '@/domains/administracion/api'

const GLOBAL = makePerfil({ id: 'admin-g', rol: 'administrador', sucursal_id: null })
const SUCURSAL = makePerfil({ id: 'admin-a', rol: 'administrador', sucursal_id: 'suc-1' })
const PRODUCTO = { id: 'p1', nombre: 'Bidón 20 L', tipo: 'agua' as const, tipo_empaque_id: null, precio_base: 2500, activo: true, creado_en: '2026-12-01T12:00:00Z' }

beforeEach(() => {
  vi.mocked(catalogo.obtenerProductos).mockResolvedValue([PRODUCTO])
  vi.mocked(catalogo.obtenerTiposEmpaque).mockResolvedValue([])
  vi.mocked(catalogo.obtenerSucursales).mockResolvedValue([])
  vi.mocked(api.obtenerVendedores).mockResolvedValue([])
  vi.mocked(api.obtenerReglasComision).mockResolvedValue([
    { id: 'r1', tipo_producto: 'agua', porcentaje: 5, monto_fijo: null, vigente_desde: '2026-12-01T12:00:00Z', vigente_hasta: null },
  ])
  vi.mocked(api.guardarProducto).mockReset().mockResolvedValue('p2')
  vi.mocked(api.nuevaReglaComision).mockReset().mockResolvedValue()
})

it('lets only the global administrator edit catalog and commissions', async () => {
  renderWithProviders(<Administracion />, { perfil: SUCURSAL })
  expect(await screen.findByText('Bidón 20 L')).toBeInTheDocument()
  expect(await screen.findByText('5% de la venta')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Nuevo producto' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Aplicar nueva regla' })).not.toBeInTheDocument()
})

it('creates a product with the parsed price and applies a new commission rule', async () => {
  renderWithProviders(<Administracion />, { perfil: GLOBAL })
  fireEvent.click(await screen.findByRole('button', { name: 'Nuevo producto' }))
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Hielo saco 10 kg' } })
  fireEvent.change(screen.getByLabelText('Tipo', { selector: 'form[class*="space-y-4"] select' }), { target: { value: 'hielo' } })
  fireEvent.change(screen.getByLabelText('Precio por unidad'), { target: { value: '3500' } })
  fireEvent.change(screen.getByLabelText('Precio por mayor'), { target: { value: '3000' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }))
  await waitFor(() => expect(api.guardarProducto).toHaveBeenCalledWith({
    id: undefined, nombre: 'Hielo saco 10 kg', tipo: 'hielo', tipo_empaque_id: null, precio_base: 3500, precio_mayor: 3000, precio_departamento: null, activo: true,
  }))

  fireEvent.change(await screen.findByLabelText('Porcentaje (%)'), { target: { value: '7,5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar nueva regla' }))
  await waitFor(() => expect(api.nuevaReglaComision).toHaveBeenCalledWith('agua', 7.5, null, null))
})

it('shows report totals for the branch of a branch administrator', async () => {
  vi.mocked(api.obtenerReporte).mockResolvedValue({
    total: 12500, ventas: 3, unidades: 5,
    por_periodo: [{ periodo: '2026-12-15', total: 12500, ventas: 3, unidades: 5 }],
    por_vendedor: [{ vendedor_id: 'v1', vendedor: 'Diego Rojas', total: 12500, ventas: 3, unidades: 5, comision: 625 }],
    por_producto: [{ producto_id: 'p1', producto: 'Bidón 20 L', total: 12500, ventas: 3, unidades: 5 }],
  })
  renderWithProviders(<Reportes />, { perfil: SUCURSAL })
  expect(await screen.findByText('Diego Rojas')).toBeInTheDocument()
  expect(screen.getByText('Comisión del rango: $625')).toBeInTheDocument()
  expect(api.obtenerReporte).toHaveBeenCalledWith(expect.objectContaining({ sucursalId: 'suc-1', agrupacion: 'dia' }))
})

it('alerts inactive customers and opens a customer history', async () => {
  vi.mocked(api.obtenerSeguimientoClientes).mockResolvedValue([
    { cliente_id: 'c1', nombre: 'Almacén Sol', sucursal_id: 'suc-1', vendedor_id: 'v1', vendedor: 'Diego Rojas', compras: 4, total_comprado: 20000,
      ultima_compra: '2026-11-20T15:00:00Z', dias_sin_comprar: 25, dias_configurados: 7, inactivo: true },
    { cliente_id: 'c2', nombre: 'Kiosko Luna', sucursal_id: 'suc-1', vendedor_id: 'v1', vendedor: 'Diego Rojas', compras: 9, total_comprado: 45000,
      ultima_compra: '2026-12-15T15:00:00Z', dias_sin_comprar: 0, dias_configurados: 7, inactivo: false },
  ])
  vi.mocked(api.obtenerHistorialCliente).mockResolvedValue([
    { id: 'v1', creado_en: '2026-11-20T15:00:00Z', total: 5000, descuento: 0, metodo_pago: 'efectivo', anulado: false,
      vendedor: { nombres: 'Diego', apellidos: 'Rojas' }, venta_detalles: [{ cantidad: 2, subtotal: 5000, producto: { nombre: 'Bidón 20 L' } }] },
  ])
  renderWithProviders(<SeguimientoClientes />, { perfil: SUCURSAL })
  expect(await screen.findByText('1 cliente inactivo')).toBeInTheDocument()
  expect(screen.queryByText('Kiosko Luna')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Días sin compra para alertar')).not.toBeInTheDocument()
  fireEvent.click(screen.getByText('Almacén Sol'))
  expect(await screen.findByText(/2 × Bidón 20 L/)).toBeInTheDocument()
  expect(api.obtenerHistorialCliente).toHaveBeenCalledWith('c1', 0)
  expect(api.obtenerSeguimientoClientes).toHaveBeenCalledWith(undefined)
})
