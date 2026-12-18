import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../test/render'
import CompartirUbicacion from './CompartirUbicacion'
import * as api from '../api'

vi.mock('../api', () => ({ registrarUbicacion: vi.fn() }))

function mockGeo() {
  let ok!: PositionCallback
  let fail!: PositionErrorCallback
  const clearWatch = vi.fn()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { watchPosition: (a: PositionCallback, b: PositionErrorCallback) => { ok = a; fail = b; return 7 }, clearWatch },
  })
  return { emitir: (lat: number) => act(() => ok({ coords: { latitude: lat, longitude: -70.3, accuracy: 12 } } as GeolocationPosition)), fallar: (code: number) => act(() => fail({ code } as GeolocationPositionError)), clearWatch }
}

afterEach(() => vi.clearAllMocks())

describe('HU-16 · CompartirUbicacion', () => {
  it('no pide ubicación hasta que el vendedor activa y envía un punto cada 5 minutos', async () => {
    const geo = mockGeo()
    vi.mocked(api.registrarUbicacion).mockResolvedValue(true)
    renderWithProviders(<CompartirUbicacion />)
    expect(screen.getByText('Ubicación en ruta desactivada')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Compartir ubicación' }))
    geo.emitir(-18.4)
    geo.emitir(-18.5)
    await waitFor(() => expect(screen.getByText(/Último punto guardado/)).toBeInTheDocument())
    expect(api.registrarUbicacion).toHaveBeenCalledTimes(1)
    expect(api.registrarUbicacion).toHaveBeenCalledWith(-18.4, -70.3, 12)
    fireEvent.click(screen.getByRole('button', { name: 'Dejar de compartir' }))
    expect(geo.clearWatch).toHaveBeenCalledWith(7)
  })

  it('avisa fuera de horario y con permiso denegado deja la app usable', async () => {
    const geo = mockGeo()
    vi.mocked(api.registrarUbicacion).mockResolvedValue(false)
    renderWithProviders(<CompartirUbicacion />)
    fireEvent.click(screen.getByRole('button', { name: 'Compartir ubicación' }))
    geo.emitir(-18.4)
    expect(await screen.findByText(/Fuera del horario de jornada/)).toBeInTheDocument()
    geo.fallar(1)
    expect(await screen.findByText(/Permiso de ubicación denegado/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compartir ubicación' })).toBeEnabled()
  })
})
