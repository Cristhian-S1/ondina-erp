import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makePerfil, renderWithProviders } from '@/test/render'
import { obtenerSucursalDashboard } from '@/lib/dashboard'
import Dashboard from './Dashboard'

vi.mock('@/lib/dashboard', () => ({ obtenerSucursalDashboard: vi.fn() }))
vi.mock('@/domains/ventas/hooks/useCargaVendedor', () => ({ useCargaVendedor: () => ({
  data: [{ producto_id: 'p1', cantidad: 20, producto: { nombre: 'Bidón POL' } }, { producto_id: 'p2', cantidad: 0, producto: { nombre: 'Hielo' } }],
  isLoading: false, error: null, refetch: vi.fn(),
}) }))
beforeEach(() => vi.resetAllMocks())
describe('Dashboard branch query', () => {
  it('shows loading, then a safe error and retries successfully', async () => {
    vi.mocked(obtenerSucursalDashboard).mockRejectedValueOnce(new Error('private SQL'))
      .mockResolvedValueOnce({ id: 'suc-1', nombre: 'Matriz' } as Awaited<ReturnType<typeof obtenerSucursalDashboard>>)
    renderWithProviders(<Dashboard />)
    expect(screen.getByText(/Cargando sucursal\.\.\./)).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('No fue posible cargar la sucursal')
    expect(screen.queryByText(/Cargando sucursal\.\.\./)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText(/en Matriz$/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('does not fetch without a branch', () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ sucursal_id: null }) })
    expect(obtenerSucursalDashboard).not.toHaveBeenCalled()
    expect(screen.getByText(/en Todas las sucursales$/)).toBeInTheDocument()
  })

  it('puts the role task first and lists the role screens with what they do', () => {
    vi.mocked(obtenerSucursalDashboard).mockResolvedValue({ id: 'suc-1', nombre: 'Matriz' } as Awaited<ReturnType<typeof obtenerSucursalDashboard>>)
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'vendedor' }) })
    expect(screen.queryByText(/^Hola/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar venta' })).toHaveAttribute('href', '/ventas/registrar')
    expect(screen.getByRole('link', { name: /Clientes\s*Cartera de clientes y alta nueva/ })).toHaveAttribute('href', '/clientes')
    expect(screen.queryByRole('link', { name: /Despachos/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Bodega' })).not.toBeInTheDocument()
  })
  it('merges the old sales summary: the seller home shows what is left to sell', async () => {
    vi.mocked(obtenerSucursalDashboard).mockResolvedValue({ id: 'suc-1', nombre: 'Matriz' } as Awaited<ReturnType<typeof obtenerSucursalDashboard>>)
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'vendedor' }) })
    const carga = await screen.findByRole('region', { name: 'Mi carga de hoy' })
    expect(carga).toHaveTextContent('Bidón POL')
    expect(carga).not.toHaveTextContent('Hielo')
    expect(screen.queryByRole('link', { name: /Resumen/ })).not.toBeInTheDocument()
  })
  it('groups screens by area for roles that see more than one', () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'administrador', sucursal_id: null }) })
    for (const area of ['Ventas', 'Bodega', 'Producción', 'Administración']) {
      expect(screen.getByRole('heading', { name: area })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: /Usuarios/ })).toHaveAttribute('href', '/usuarios')
    expect(screen.queryByRole('link', { name: /Auditoría/ })).not.toBeInTheDocument()
  })
})
