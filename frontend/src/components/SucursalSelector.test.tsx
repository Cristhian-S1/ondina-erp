import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import { obtenerSucursales } from '@/lib/catalog'
import SucursalSelector from './SucursalSelector'

vi.mock('@/lib/catalog', () => ({ obtenerSucursales: vi.fn() }))
beforeEach(() => vi.clearAllMocks())
const suc = (id: string, nombre: string) => ({ id, nombre, activa: true, direccion: 'Calle 1', comuna: null, region: null, telefono: null, creado_en: '2026-01-01' })

it('con una sola sucursal activa la elige sola y no muestra el selector', async () => {
  vi.mocked(obtenerSucursales).mockResolvedValue([suc('s1', 'Norte')])
  const onChange = vi.fn()
  renderWithProviders(<SucursalSelector value="" onChange={onChange} />)
  await waitFor(() => expect(onChange).toHaveBeenCalledWith('s1'))
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
})
it('con varias sucursales no elige ninguna y reporta la elegida', async () => {
  vi.mocked(obtenerSucursales).mockResolvedValue([suc('s1', 'Norte'), suc('s2', 'Sur')])
  const onChange = vi.fn()
  renderWithProviders(<SucursalSelector value="" onChange={onChange} />)
  await screen.findByRole('option', { name: 'Norte' })
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('combobox', { name: 'Sucursal' }), { target: { value: 's2' } })
  expect(onChange).toHaveBeenCalledWith('s2')
})
it('distingue el fallo de lectura de la falta de sucursal activa y permite reintentar', async () => {
  vi.mocked(obtenerSucursales).mockRejectedValue(new Error('Network'))
  renderWithProviders(<SucursalSelector value="" onChange={() => {}} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('No fue posible cargar los datos de la empresa')
  vi.mocked(obtenerSucursales).mockResolvedValue([])
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('No hay una sucursal activa configurada.')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
