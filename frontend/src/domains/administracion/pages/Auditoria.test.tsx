import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders, makePerfil } from '@/test/render'
import Auditoria from './Auditoria'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/domains/administracion/api', () => ({ obtenerPaginaAuditoria: vi.fn() }))
import * as api from '@/domains/administracion/api'

const ADMIN = makePerfil({ rol: 'administrador' })

beforeEach(() => {
  vi.mocked(api.obtenerPaginaAuditoria).mockReset().mockResolvedValue({ total: 2, filas: [
    { id: 2, tabla: 'productos', accion: 'UPDATE', creado_en: '2026-12-18T15:00:00Z', motivo: null,
      valores_anteriores: { id: 'p1', precio_base: 1000, nombre: 'Bidón', actualizado_en: 'a' },
      valores_nuevos: { id: 'p1', precio_base: 1200, nombre: 'Bidón', actualizado_en: 'b' },
      usuario: { nombres: 'Ana', apellidos: 'Pérez' } },
    { id: 1, tabla: 'ventas', accion: 'INSERT', creado_en: '2026-12-18T14:00:00Z', motivo: 'Venta anulada por error',
      valores_anteriores: null, valores_nuevos: { id: 'v1' }, usuario: null },
  ] })
})

it('muestra quién cambió qué, con solo los campos que cambiaron', async () => {
  renderWithProviders(<Auditoria />, { perfil: ADMIN })
  expect(await screen.findByText('Modificación en Productos')).toBeInTheDocument()
  expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
  expect(screen.getByText('1 campo cambiado')).toBeInTheDocument()
  expect(screen.getByText('precio base:')).toBeInTheDocument()
  expect(screen.getByText('1000 → 1200')).toBeInTheDocument()
  expect(screen.queryByText(/actualizado en/)).not.toBeInTheDocument()
  expect(screen.getByText('Creación en Ventas')).toBeInTheDocument()
  expect(screen.getByText('Sistema')).toBeInTheDocument()
  expect(screen.getByText('Motivo: Venta anulada por error')).toBeInTheDocument()
})

it('filtra por área y vuelve a la primera página', async () => {
  renderWithProviders(<Auditoria />, { perfil: ADMIN })
  await screen.findByText('Modificación en Productos')
  fireEvent.change(screen.getByLabelText('Área'), { target: { value: 'ventas' } })
  await waitFor(() => expect(api.obtenerPaginaAuditoria).toHaveBeenLastCalledWith({ pagina: 1, tabla: 'ventas' }))
})

it('explica el error y permite reintentar', async () => {
  vi.mocked(api.obtenerPaginaAuditoria).mockRejectedValueOnce(new Error('x'))
  renderWithProviders(<Auditoria />, { perfil: ADMIN })
  expect(await screen.findByText('No fue posible cargar el historial. Inténtalo de nuevo.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('Modificación en Productos')).toBeInTheDocument()
})
