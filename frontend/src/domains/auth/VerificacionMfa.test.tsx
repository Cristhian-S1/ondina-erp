import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '@/context/auth-context'
import ProtectedRoute from '@/components/ProtectedRoute'
import { makePerfil } from '@/test/render'

const api = vi.hoisted(() => ({ prepararMfa: vi.fn(), verificarMfa: vi.fn() }))
vi.mock('./api', () => api)

function setup(mfaPendiente = true) {
  const signOut = vi.fn().mockResolvedValue(undefined)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={{ perfil: makePerfil({ rol: 'administrador' }), loading: false, mfaPendiente, signIn: vi.fn(), signOut }}>
        <MemoryRouter><Routes><Route element={<ProtectedRoute />}><Route path="/" element={<p>ERP</p>} /></Route></Routes></MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return signOut
}
beforeEach(() => vi.resetAllMocks())

describe('VerificacionMfa', () => {
  it('replaces the ERP while the second factor is pending', async () => {
    api.prepararMfa.mockResolvedValue({ factorId: 'f1' })
    const signOut = setup()
    expect(await screen.findByLabelText('Código de 6 números')).toBeInTheDocument()
    expect(screen.queryByText('ERP')).not.toBeInTheDocument()
    expect(screen.queryByAltText(/QR/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(signOut).toHaveBeenCalled()
  })
  it('opens the ERP once the session is verified', () => {
    setup(false)
    expect(screen.getByText('ERP')).toBeInTheDocument()
  })
  it('enrolls with QR and manual key, accepts a spaced code and reports a wrong one', async () => {
    api.prepararMfa.mockResolvedValue({ factorId: 'f2', alta: { qr: 'data:image/svg+xml;utf-8,x', clave: 'ABC' } })
    api.verificarMfa.mockRejectedValue(new Error('Código incorrecto o vencido.'))
    setup()
    const campo = await screen.findByLabelText('Código de 6 números')
    expect(screen.getByAltText(/QR/)).toBeInTheDocument()
    expect(screen.getByText('ABC')).toBeInTheDocument()
    fireEvent.change(campo, { target: { value: '12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }))
    expect(await screen.findByText('Escribe los 6 números del código.')).toBeInTheDocument()
    expect(api.verificarMfa).not.toHaveBeenCalled()
    fireEvent.change(campo, { target: { value: '123 456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Código incorrecto')
    expect(api.verificarMfa).toHaveBeenCalledWith('f2', '123456')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Verificar' })).toBeEnabled())
  })
})
