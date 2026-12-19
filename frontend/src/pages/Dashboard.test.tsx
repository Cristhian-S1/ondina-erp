import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makePerfil, renderWithProviders } from '@/test/render'
import Dashboard from './Dashboard'

describe('Dashboard con una sola sucursal', () => {
  it('no muestra la sucursal, tenga o no una asignada', () => {
    renderWithProviders(<Dashboard />)
    expect(screen.queryByText(/sucursal/i)).not.toBeInTheDocument()
  })
  it('el administrador general tampoco ve «Todas las sucursales»', () => {
    renderWithProviders(<Dashboard />, { perfil: makePerfil({ sucursal_id: null, rol: 'administrador' }) })
    expect(screen.queryByText(/sucursal/i)).not.toBeInTheDocument()
  })
})
