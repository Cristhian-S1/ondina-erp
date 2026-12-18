import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '@/context/auth-context'
import { makePerfil } from '@/test/render'
import type { Role } from '@/types'
import DashboardLayout from './DashboardLayout'
import { obtenerSucursalDashboard } from '@/lib/dashboard'

vi.mock('@/domains/ventas/components/CompartirUbicacion', () => ({ default: () => null }))
vi.mock('@/domains/ventas/components/ColaVentasPendientes', () => ({ default: () => null }))

vi.mock('@/domains', () => ({ domains: [
  { titulo: 'Bodega', nav: [{ path: '/stock', label: 'Stock', roles: ['bodega', 'administrador'], icon: () => null }] },
  { titulo: 'Administración', nav: [{ path: '/reportes', label: 'Reportes', roles: ['administrador'], icon: () => null }] },
] }))
vi.mock('@/lib/dashboard', () => ({ obtenerSucursalDashboard: vi.fn().mockResolvedValue({ id: 'suc-1', nombre: 'Sucursal Norte' }) }))
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })) })
})
function setup(path: string, role: Role) {
  return render(<><AuthContext.Provider value={{ perfil: makePerfil({ rol: role }), loading: false, signIn: vi.fn(), signOut: vi.fn() }}>
    <MemoryRouter initialEntries={[path]}><Routes>
      <Route element={<DashboardLayout />}>
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/stock" element={<p>Stock page</p>} />
        <Route path="/reportes" element={<p>Reportes page</p>} />
      </Route>
    </Routes></MemoryRouter>
  </AuthContext.Provider></>)
}
describe('Dashboard navigation', () => {
  it('makes the closed mobile sidebar inert and exposes its toggle state', () => {
    const { container } = setup('/', 'bodega')
    const toggle = screen.getByRole('button', { name: 'Alternar menú lateral' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    const sidebar = container.querySelector('aside')!
    expect(toggle).toHaveAttribute('aria-controls', sidebar.id)
    expect(sidebar).toHaveAttribute('inert')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(sidebar).not.toHaveAttribute('inert')
  })
  it('moves focus into the drawer and restores the menu button on Escape', () => {
    setup('/', 'bodega')
    const toggle = screen.getByRole('button', { name: 'Alternar menú lateral' })
    toggle.focus()
    fireEvent.click(toggle)
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
  })
  it('restores the menu button after navigation closes the drawer', () => {
    setup('/', 'bodega')
    const toggle = screen.getByRole('button', { name: 'Alternar menú lateral' })
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('link', { name: 'Stock' }))
    expect(toggle).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('declara el drawer abierto como diálogo modal y vuelve inerte el contenido', () => {
    const { container } = setup('/', 'bodega')
    const contenido = screen.getByRole('main').parentElement!
    expect(contenido).not.toHaveAttribute('inert')
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    const drawer = screen.getByRole('dialog', { name: 'Menú principal' })
    expect(drawer).toHaveAttribute('aria-modal', 'true')
    expect(drawer).toBe(container.querySelector('aside'))
    expect(contenido).toHaveAttribute('inert')
  })

  it('cicla el foco con Tab y Shift+Tab dentro del drawer', () => {
    setup('/', 'bodega')
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    const drawer = screen.getByRole('dialog', { name: 'Menú principal' })
    const foco = Array.from(drawer.querySelectorAll<HTMLElement>('a, button'))
    const primero = foco[0]
    const ultimo = foco[foco.length - 1]
    ultimo.focus()
    fireEvent.keyDown(ultimo, { key: 'Tab' })
    expect(primero).toHaveFocus()
    fireEvent.keyDown(primero, { key: 'Tab', shiftKey: true })
    expect(ultimo).toHaveFocus()
  })

  it('cierra el drawer con el botón Cerrar menú y devuelve el foco', () => {
    setup('/', 'bodega')
    const toggle = screen.getByRole('button', { name: 'Alternar menú lateral' })
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }))
    expect(toggle).toHaveFocus()
  })

  it('cierra el drawer al cruzar el breakpoint móvil → escritorio → móvil', () => {
    let desktop = false
    const listeners = new Set<() => void>()
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({
        get matches() { return desktop },
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      })),
    })
    const cambiarAncho = (esEscritorio: boolean) => {
      desktop = esEscritorio
      act(() => listeners.forEach((listener) => listener()))
    }
    const { container } = setup('/', 'bodega')
    const toggle = screen.getByRole('button', { name: 'Alternar menú lateral' })
    fireEvent.click(toggle)
    expect(screen.getByRole('dialog', { name: 'Menú principal' })).toBeInTheDocument()

    cambiarAncho(true)
    cambiarAncho(false)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(container.querySelector('aside')).toHaveAttribute('inert')
    expect(container.querySelector('div.fixed.inset-0')).not.toBeInTheDocument()
  })

  it('no muestra la campana de notificaciones sin acción', () => {
    setup('/', 'bodega')
    expect(screen.queryByRole('button', { name: 'Notificaciones' })).not.toBeInTheDocument()
  })

  it('muestra nombre, rol y sucursal del usuario en el drawer móvil', async () => {
    setup('/', 'bodega')
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    const drawer = screen.getByRole('dialog', { name: 'Menú principal' })
    expect(drawer).toHaveTextContent('Ana López')
    expect(drawer).toHaveTextContent('Bodega')
    expect(await screen.findByText('Sucursal Norte')).toBeInTheDocument()
  })

  it('no marca como Próximamente las rutas de administración ya construidas', () => {
    setup('/', 'administrador')
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    expect(screen.getByRole('link', { name: /Reportes/ })).not.toHaveTextContent('Próximamente')
    expect(screen.getByRole('link', { name: /Stock/ })).not.toHaveTextContent('Próximamente')
  })

  it('agrupa el menú por área solo cuando el rol ve más de una', () => {
    const admin = setup('/', 'administrador')
    for (const area of ['Bodega', 'Administración']) {
      expect(screen.getByRole('group', { name: area, hidden: true })).toBeInTheDocument()
      expect(screen.getByText(area, { selector: 'nav p' })).toBeInTheDocument()
    }
    admin.unmount()
    setup('/', 'bodega')
    expect(screen.queryByText('Bodega', { selector: 'nav p' })).not.toBeInTheDocument()
  })
  it('muestra el título de la pantalla en la cabecera', () => {
    setup('/stock', 'bodega')
    expect(screen.getByText('Stock', { selector: 'header p' })).toBeInTheDocument()
  })
  it('actualiza document.title según la ruta', () => {
    setup('/stock', 'bodega')
    expect(document.title).toBe('Stock · Ondina')
  })

  it('R3-02: al cambiar de sucursal y fallar la lectura nueva no conserva el nombre anterior', async () => {
    const mocked = vi.mocked(obtenerSucursalDashboard)
    mocked.mockResolvedValueOnce({ id: 'suc-1', nombre: 'Sucursal A' } as never)
    mocked.mockRejectedValueOnce(new Error('falla'))
    const tree = (sucursal: string) => (
      <AuthContext.Provider value={{ perfil: makePerfil({ rol: 'bodega', sucursal_id: sucursal }), loading: false, signIn: vi.fn(), signOut: vi.fn() }}>
        <MemoryRouter initialEntries={['/']}><Routes>
          <Route element={<DashboardLayout />}><Route path="/" element={<p>Home page</p>} /></Route>
        </Routes></MemoryRouter>
      </AuthContext.Provider>
    )
    const { rerender } = render(tree('suc-1'))
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    expect(await screen.findByText('Sucursal A')).toBeInTheDocument()
    rerender(tree('suc-2'))
    await waitFor(() => expect(mocked).toHaveBeenCalledWith('suc-2'))
    expect(screen.queryByText('Sucursal A')).not.toBeInTheDocument()
    expect(screen.getByText('Sucursal asignada')).toBeInTheDocument()
  })

  it('R3-05: "Cerrar sesión" conserva nombre accesible explícito al colapsar la barra', () => {
    setup('/', 'bodega')
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toHaveAttribute('aria-label', 'Cerrar sesión')
  })
})

describe('#172 · cerrar sesión con ventas sin enviar', () => {
  function setupVendedor(signOut: () => Promise<void>) {
    const vista = render(<AuthContext.Provider value={{ perfil: makePerfil({ rol: 'vendedor', id: 'u1' }), loading: false, signIn: vi.fn(), signOut }}>
      <MemoryRouter initialEntries={['/']}><Routes>
        <Route element={<DashboardLayout />}><Route path="/" element={<p>Home page</p>} /></Route>
      </Routes></MemoryRouter>
    </AuthContext.Provider>)
    fireEvent.click(screen.getByRole('button', { name: 'Alternar menú lateral' }))
    return vista
  }
  const pendiente = JSON.stringify([{ clave: 'k1', creadaEn: new Date().toISOString(), args: {} }])

  it('sin ventas pendientes cierra sesión directamente', () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    setupVendedor(signOut)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('con pendientes pregunta; volver no cierra y borrar cierra y vacía la cola', async () => {
    localStorage.setItem('ondina:cola-ventas:u1', pendiente)
    const signOut = vi.fn().mockResolvedValue(undefined)
    setupVendedor(signOut)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByText(/Hay 1 venta\(s\) guardada\(s\) en este teléfono/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Volver y enviarlas' }))
    expect(signOut).not.toHaveBeenCalled()
    expect(localStorage.getItem('ondina:cola-ventas:u1')).toBe(pendiente)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Borrarlas y cerrar sesión' }))
    expect(signOut).toHaveBeenCalledOnce()
    await waitFor(() => expect(localStorage.getItem('ondina:cola-ventas:u1')).toBeNull())
    localStorage.clear()
  })

  it('si el cierre de sesión falla, la cola se conserva', async () => {
    localStorage.setItem('ondina:cola-ventas:u1', pendiente)
    const signOut = vi.fn().mockRejectedValue(new Error('red'))
    setupVendedor(signOut)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Borrarlas y cerrar sesión' }))
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce())
    expect(localStorage.getItem('ondina:cola-ventas:u1')).toBe(pendiente)
    localStorage.clear()
  })
})
