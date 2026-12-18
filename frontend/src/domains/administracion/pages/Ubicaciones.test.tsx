import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/render'
import * as catalogo from '@/lib/catalog'
import * as api from '@/domains/administracion/api'
import Ubicaciones from './Ubicaciones'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/lib/catalog', () => ({ obtenerSucursales: vi.fn() }))
vi.mock('@/domains/administracion/api', () => ({ obtenerVendedores: vi.fn(), obtenerRutaVendedor: vi.fn() }))
vi.mock('../components/MapaRuta', () => ({ default: ({ puntos }: { puntos: unknown[] }) => <div>mapa con {puntos.length} puntos</div> }))

const admin = { id: 'a1', rol: 'administrador' as const, sucursal_id: null }

beforeEach(() => {
  vi.mocked(catalogo.obtenerSucursales).mockResolvedValue([{ id: 's1', nombre: 'Arica' }] as never)
  vi.mocked(api.obtenerVendedores).mockResolvedValue([{ id: 'v1', nombres: 'Ana', apellidos: 'Pérez' }])
})

describe('HU-16 · Ubicaciones', () => {
  it('muestra la ruta del día del vendedor elegido con coordenadas sintéticas', async () => {
    vi.mocked(api.obtenerRutaVendedor).mockResolvedValue([
      { id: 1, latitud: -18.4, longitud: -70.3, precision_m: 12, registrado_en: '2026-12-17T13:05:00Z' },
      { id: 2, latitud: -18.5, longitud: -70.31, precision_m: null, registrado_en: '2026-12-17T13:15:00Z' },
    ])
    renderWithProviders(<Ubicaciones />, { perfil: admin as never })
    expect(screen.getByText('Elige sucursal y vendedor para ver su ruta.')).toBeInTheDocument()
    fireEvent.change(await screen.findByLabelText('Sucursal'), { target: { value: 's1' } })
    fireEvent.change(await screen.findByLabelText('Vendedor'), { target: { value: 'v1' } })
    expect(await screen.findByText('mapa con 2 puntos')).toBeInTheDocument()
    expect(screen.getByText('± 12 m')).toBeInTheDocument()
    expect(api.obtenerRutaVendedor).toHaveBeenCalledWith('v1', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })

  it('explica cuando no hay puntos', async () => {
    vi.mocked(api.obtenerRutaVendedor).mockResolvedValue([])
    renderWithProviders(<Ubicaciones />, { perfil: admin as never })
    fireEvent.change(await screen.findByLabelText('Sucursal'), { target: { value: 's1' } })
    fireEvent.change(await screen.findByLabelText('Vendedor'), { target: { value: 'v1' } })
    expect(await screen.findByText(/Sin puntos ese día/)).toBeInTheDocument()
  })
})
