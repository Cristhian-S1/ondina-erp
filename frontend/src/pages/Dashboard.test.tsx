import { screen, within } from '@testing-library/react'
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
describe('Dashboard', () => {
  it('shows no branch text and does not fetch the branch', () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'administrador' }) })
    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.queryByText(/sucursal/i)).not.toBeInTheDocument()
    expect(obtenerSucursalDashboard).not.toHaveBeenCalled()
  })

  it('puts the role task first and lists the role screens with what they do', () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'vendedor' }) })
    expect(screen.queryByText(/^Hola/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar venta' })).toHaveAttribute('href', '/ventas/registrar')
    expect(screen.getByRole('link', { name: /Clientes\s*Cartera de clientes y alta nueva/ })).toHaveAttribute('href', '/clientes')
    expect(screen.queryByRole('link', { name: /Despachos/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Bodega' })).not.toBeInTheDocument()
  })
  it('merges the old sales summary: the seller home shows what is left to sell', async () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'vendedor' }) })
    const carga = await screen.findByRole('region', { name: 'Mi carga de hoy' })
    expect(carga).toHaveTextContent('Bidón POL')
    expect(carga).not.toHaveTextContent('Hielo')
    expect(screen.queryByRole('link', { name: /Resumen/ })).not.toBeInTheDocument()
  })
  it('admin home shows the daily task and frequent screens, and folds the rest by area', () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ rol: 'administrador', sucursal_id: null }) })
    expect(screen.getByRole('link', { name: 'Ventas del día' })).toHaveAttribute('href', '/ventas/dia')
    const frecuentes = screen.getByRole('region', { name: 'Accesos frecuentes' })
    expect(within(frecuentes).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/reportes', '/stock', '/seguimiento-clientes', '/usuarios'])
    const resto = screen.getByText('Todas las secciones').closest('details')
    expect(resto).not.toHaveAttribute('open')
    for (const area of ['Ventas', 'Bodega', 'Producción', 'Administración']) {
      expect(within(resto as HTMLElement).getByRole('heading', { name: area, hidden: true })).toBeInTheDocument()
    }
    expect(within(resto as HTMLElement).getByRole('link', { name: /Auditoría/, hidden: true })).toHaveAttribute('href', '/auditoria')
    // Nada se repite entre lo visible y lo plegado.
    expect(screen.getAllByRole('link', { name: /Usuarios/, hidden: true })).toHaveLength(1)
  })
})
