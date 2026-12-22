import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders, makePerfil } from '@/test/render'
import Usuarios from './Usuarios'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/lib/catalog', () => ({ obtenerSucursales: vi.fn() }))
vi.mock('@/domains/administracion/api', () => ({
  listarUsuarios: vi.fn(),
  crearUsuario: vi.fn(),
  actualizarUsuario: vi.fn(),
  cambiarEstadoUsuario: vi.fn(),
  restablecerPassword: vi.fn(),
}))
import * as catalogo from '@/lib/catalog'
import * as api from '@/domains/administracion/api'

const SUCURSAL = makePerfil({ id: 'admin-a', rol: 'administrador', sucursal_id: 'suc-1' })
const VENDEDOR = {
  id: 'v1', email: 'vendedor1.arica@ondina.cl', nombres: 'Ana', apellidos: 'Rojas', rut: null, telefono: null,
  rol: 'vendedor' as const, sucursal_id: 'suc-1', activo: true, creado_en: '2026-12-01T12:00:00Z',
}

beforeEach(() => {
  vi.mocked(catalogo.obtenerSucursales).mockResolvedValue([{ id: 'suc-1', nombre: 'Arica' }] as never)
  vi.mocked(api.listarUsuarios).mockResolvedValue([VENDEDOR])
  vi.mocked(api.crearUsuario).mockReset().mockResolvedValue('v2')
  vi.mocked(api.cambiarEstadoUsuario).mockReset().mockResolvedValue(undefined)
})

it('a branch admin creates a seller in their own branch and cannot pick the administrator role', async () => {
  renderWithProviders(<Usuarios />, { perfil: SUCURSAL })
  expect(await screen.findByText('vendedor1.arica@ondina.cl')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo usuario' }))
  const dialogo = screen.getByRole('dialog')
  expect(within(dialogo).queryByRole('option', { name: 'Administrador' })).not.toBeInTheDocument()
  fireEvent.change(within(dialogo).getByLabelText('Nombres'), { target: { value: 'Luis' } })
  fireEvent.change(within(dialogo).getByLabelText('Apellidos'), { target: { value: 'Pérez' } })
  fireEvent.change(within(dialogo).getByLabelText('Correo de acceso'), { target: { value: 'vendedor2.arica@ondina.cl' } })
  const crear = within(dialogo).getByRole('button', { name: 'Crear usuario' })
  fireEvent.change(within(dialogo).getByLabelText(/Contraseña inicial/), { target: { value: 'corta' } })
  expect(crear).toBeDisabled()
  fireEvent.change(within(dialogo).getByLabelText(/Contraseña inicial/), { target: { value: 'Vendedor2Arica' } })
  fireEvent.click(crear)
  await waitFor(() => expect(api.crearUsuario).toHaveBeenCalledWith({
    nombres: 'Luis', apellidos: 'Pérez', rut: '', telefono: '', rol: 'vendedor', sucursal_id: 'suc-1',
    email: 'vendedor2.arica@ondina.cl', password: 'Vendedor2Arica',
  }))
})

it('deactivates a user after confirming', async () => {
  renderWithProviders(<Usuarios />, { perfil: SUCURSAL })
  fireEvent.click(await screen.findByRole('button', { name: 'Desactivar' }))
  expect(screen.getByRole('dialog', { name: /^Desactivar a \S+/ })).toBeInTheDocument()
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desactivar' }))
  await waitFor(() => expect(api.cambiarEstadoUsuario).toHaveBeenCalledWith('v1', false))
})

it('#146 · the global admin creates a read-only owner without a branch', async () => {
  renderWithProviders(<Usuarios />, { perfil: makePerfil({ id: 'admin-g', rol: 'administrador', sucursal_id: null }) })
  fireEvent.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))
  const dialogo = screen.getByRole('dialog')
  fireEvent.change(within(dialogo).getByLabelText('Rol'), { target: { value: 'dueno' } })
  expect(within(dialogo).getByText(/sin poder modificar nada/)).toBeInTheDocument()
  fireEvent.change(within(dialogo).getByLabelText('Nombres'), { target: { value: 'Rosa' } })
  fireEvent.change(within(dialogo).getByLabelText('Apellidos'), { target: { value: 'Díaz' } })
  fireEvent.change(within(dialogo).getByLabelText('Correo de acceso'), { target: { value: 'duena@ondina.cl' } })
  fireEvent.change(within(dialogo).getByLabelText(/Contraseña inicial/), { target: { value: 'DuenaOndina1' } })
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear usuario' }))
  await waitFor(() => expect(api.crearUsuario).toHaveBeenCalledWith(expect.objectContaining({ rol: 'dueno', sucursal_id: null })))
})

it('#146 · a branch admin cannot create an owner', async () => {
  renderWithProviders(<Usuarios />, { perfil: SUCURSAL })
  fireEvent.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))
  expect(within(screen.getByRole('dialog')).queryByRole('option', { name: /Dueño/ })).not.toBeInTheDocument()
})
