import { expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '@/test/render'
import VisitaSinCompra from './VisitaSinCompra'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/domains/ventas/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/domains/ventas/api')>()),
  registrarVisitaSinCompra: vi.fn(),
}))
import * as api from '@/domains/ventas/api'

it('#142 · registra la visita con motivo y exige descripción para "Otro"', async () => {
  vi.mocked(api.registrarVisitaSinCompra).mockResolvedValue()
  const onRegistrada = vi.fn()
  renderWithProviders(<VisitaSinCompra cliente={{ id: 'c1', nombre: 'Doña María' }} onClose={() => {}} onRegistrada={onRegistrada} />)
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'otro' } })
  const registrar = screen.getByRole('button', { name: 'Registrar visita' })
  expect(registrar).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Observación'), { target: { value: 'Se cambió de local' } })
  fireEvent.click(registrar)
  await waitFor(() => expect(api.registrarVisitaSinCompra).toHaveBeenCalledWith('c1', 'otro', 'Se cambió de local'))
  expect(onRegistrada).toHaveBeenCalledWith('Doña María')
})
