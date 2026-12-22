import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within, fireEvent } from '@testing-library/react'
import { renderWithProviders, makePerfil } from '@/test/render'
import RegistrarVenta from './RegistrarVenta'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/domains/ventas/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/domains/ventas/api')>()
  return {
    ...actual,
    obtenerResumenVenta: vi.fn().mockResolvedValue({ id: 'venta-123', total: 1733 }),
    obtenerClientesRuta: vi.fn(),
    obtenerProductosVenta: vi.fn(),
    obtenerCargaVendedor: vi.fn(),
    registrarVenta: vi.fn(),
  }
})

import * as api from '@/domains/ventas/api'

const PERFIL = makePerfil({ id: 'vendedor-1' })

const PRODUCTOS = [
  { id: 'p1', nombre: 'Bidón POL', tipo: 'agua', tipo_empaque_id: 't1', precio_base: 1000, activo: true, creado_en: '2026-01-01T00:00:00Z', tipo_empaque: { id: 't1', nombre: 'Bidón 20L', categoria: 'retornable' } },
  { id: 'p2', nombre: 'Bidón PET', tipo: 'agua', tipo_empaque_id: 't1', precio_base: 1000, activo: true, creado_en: '2026-01-01T00:00:00Z', tipo_empaque: { id: 't1', nombre: 'Bidón 20L', categoria: 'retornable' } },
  { id: 'p3', nombre: 'Hielo CUBO', tipo: 'hielo', tipo_empaque_id: 't2', precio_base: 400, activo: true, creado_en: '2026-01-01T00:00:00Z', tipo_empaque: { id: 't2', nombre: 'Bolsa 2kg', categoria: 'desechable' } },
]

const CARGA = [
  { producto_id: 'p1', vendedor_id: 'vendedor-1', cantidad: 1000, modificado_en: '2026-01-01T00:00:00Z', producto: { id: 'p1', nombre: 'Bidón POL', tipo: 'agua', precio_base: 1000 } },
  { producto_id: 'p2', vendedor_id: 'vendedor-1', cantidad: 1000, modificado_en: '2026-01-01T00:00:00Z', producto: { id: 'p2', nombre: 'Bidón PET', tipo: 'agua', precio_base: 1000 } },
  { producto_id: 'p3', vendedor_id: 'vendedor-1', cantidad: 1000, modificado_en: '2026-01-01T00:00:00Z', producto: { id: 'p3', nombre: 'Hielo CUBO', tipo: 'hielo', precio_base: 400 } },
]

const CLIENTES = [
  { id: 'c1', nombre: 'Doña María', telefono: null, direccion: 'Calle 1', numero_local: null, tipo: 'minorista', activo: true, creado_en: '2026-01-01T00:00:00Z' },
]

// El desmontaje hace flush del borrador; aislar el siguiente caso después de ese cleanup.
beforeEach(() => sessionStorage.clear())

afterEach(() => {
  vi.mocked(api.obtenerClientesRuta).mockReset()
  vi.mocked(api.obtenerProductosVenta).mockReset()
  vi.mocked(api.obtenerCargaVendedor).mockReset()
  vi.mocked(api.registrarVenta).mockReset()
  vi.mocked(api.obtenerResumenVenta).mockReset().mockResolvedValue({ id: 'venta-123', total: 1733 })
  sessionStorage.clear()
})

function setup() {
  vi.mocked(api.obtenerClientesRuta).mockResolvedValue(CLIENTES)
  vi.mocked(api.obtenerProductosVenta).mockResolvedValue(PRODUCTOS)
  vi.mocked(api.obtenerCargaVendedor).mockResolvedValue(CARGA)
  vi.mocked(api.registrarVenta).mockResolvedValue({ id: 'venta-123', error: null })
}

async function renderForm() {
  setup()
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  await waitFor(() => {
    expect(screen.getByText('Registrar venta')).toBeInTheDocument()
  })
  await waitFor(() => {
    expect(boton('Bidón POL')).toBeInTheDocument()
  })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirmar venta' })).toBeEnabled())
}

function boton(producto: string) {
  return screen.getByRole('button', { name: new RegExp(`^Agregar uno: ${producto}`) })
}

function elegir(producto: string, cantidad: string) {
  fireEvent.click(boton(producto))
  const campo = screen.getByLabelText(`Cantidad de ${producto}`)
  fireEvent.change(campo, { target: { value: cantidad } })
  return campo
}

describe('HU-01 · RegistrarVenta — botones de producto', () => {
  it('cada toque suma una unidad en la misma línea y descuenta lo que queda', async () => {
    await renderForm()
    expect(screen.queryByTestId('linea-producto-venta')).not.toBeInTheDocument()
    fireEvent.click(boton('Bidón POL'))
    fireEvent.click(boton('Bidón POL'))
    fireEvent.click(boton('Hielo CUBO'))
    expect(screen.getAllByTestId('linea-producto-venta')).toHaveLength(2)
    expect(screen.getByLabelText('Cantidad de Bidón POL')).toHaveValue('2')
    expect(boton('Bidón POL')).toHaveAccessibleName(/Quedan 998$/)
    expect(screen.getByText('En esta venta: 3 unidades')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar Bidón POL' }))
    expect(screen.queryByLabelText('Cantidad de Bidón POL')).not.toBeInTheDocument()
    expect(boton('Bidón POL')).toHaveAccessibleName(/Quedan 1.000$/)
  })

  it('solo ofrece productos con carga y se detiene al agotarla', async () => {
    setup()
    vi.mocked(api.obtenerCargaVendedor).mockResolvedValue([{ ...CARGA[0], cantidad: 1 }, { ...CARGA[1], cantidad: 0 }])
    renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
    fireEvent.click(await screen.findByRole('button', { name: /^Agregar uno: Bidón POL/ }))
    expect(boton('Bidón POL')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Agregar uno: (Bidón PET|Hielo CUBO)/ })).not.toBeInTheDocument()
  })

  it('HU-05 · los vacíos siguen a la cantidad hasta corregirlos y no se piden en hielo', async () => {
    await renderForm()
    fireEvent.click(boton('Bidón POL'))
    fireEvent.click(boton('Bidón POL'))
    const vacios = screen.getByLabelText('Vacíos recibidos de Bidón POL')
    expect(vacios).toHaveValue('2')
    fireEvent.change(vacios, { target: { value: '1' } })
    fireEvent.click(boton('Bidón POL'))
    expect(vacios).toHaveValue('1')
    fireEvent.click(boton('Hielo CUBO'))
    expect(screen.queryByLabelText('Vacíos recibidos de Hielo CUBO')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
    await waitFor(() => expect(api.registrarVenta).toHaveBeenCalledTimes(1))
    expect(vi.mocked(api.registrarVenta).mock.calls[0][0].p_detalles).toEqual([
      expect.objectContaining({ producto_id: 'p1', cantidad: 3, envases_recibidos: 1 }),
      expect.objectContaining({ producto_id: 'p3', cantidad: 1, envases_recibidos: 0 }),
    ])
  })

  it('no envía detalles con cantidad 0 al backend', async () => {
    await renderForm()
    fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
    elegir('Bidón POL', '5')
    elegir('Bidón PET', '')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
    await waitFor(() => expect(api.registrarVenta).toHaveBeenCalledTimes(1))
    expect(vi.mocked(api.registrarVenta).mock.calls[0][0].p_detalles.map(d => d.cantidad)).toEqual([5])
  })

  it('restaura borradores de diez productos y descarta las filas vacías del formulario anterior', async () => {
    setup()
    const catalogo = Array.from({ length: 11 }, (_, i) => ({ ...PRODUCTOS[0], id: `p${i + 1}`, nombre: `Producto ${i + 1}` }))
    vi.mocked(api.obtenerProductosVenta).mockResolvedValue(catalogo)
    sessionStorage.setItem('ondina:draft-registrar-venta:vendedor-1', JSON.stringify({ clienteId: 'c1', metodoPago: 'efectivo', descuento: 0, detalles: catalogo.map((p, i) => ({ productoId: p.id, cantidad: i < 10 ? 2 : 0, precioUnitario: 1000 })) }))
    renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
    expect(await screen.findByLabelText('Cantidad de Producto 10')).toHaveValue('2')
    expect(screen.getAllByTestId('linea-producto-venta')).toHaveLength(10)
  })
})

it('F1 · cantidad usa flechas y conserva el error de carga al incrementarla', async () => {
  await renderForm()
  const cantidad = elegir('Bidón POL', '1000')
  fireEvent.click(screen.getAllByRole('button', { name: 'Aumentar', exact: true })[0])
  expect(cantidad).toHaveValue('1.001')
  expect(cantidad).toHaveAttribute('aria-invalid', 'true')
  expect(cantidad).toHaveAccessibleDescription('Excede tu carga')
  fireEvent.keyDown(cantidad, { key: 'ArrowDown' })
  expect(cantidad).toHaveAttribute('aria-invalid', 'false')
})

it('HU-01 · sin productos avisa y lleva el foco a los botones', async () => {
  await renderForm()
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Agrega al menos un producto')
  expect(screen.getByRole('group', { name: 'Productos de tu carga' })).toHaveFocus()
  expect(api.registrarVenta).not.toHaveBeenCalled()
})

it.each(['obtenerClientesRuta', 'obtenerProductosVenta', 'obtenerCargaVendedor'] as const)(
  'FE-05 · conserva el formulario y bloquea la venta si falla %s', async (servicio) => {
    setup()
    vi.mocked(api[servicio]).mockRejectedValue(new Error('Fallo de consulta'))
    renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
    expect(await screen.findByRole('alert')).toHaveTextContent('No fue posible cargar los datos de la venta')
    const observaciones = screen.getByLabelText('Observaciones')
    fireEvent.change(observaciones, { target: { value: 'Dejar en portería' } })
    expect(observaciones).toHaveValue('Dejar en portería')
    expect(screen.getByRole('button', { name: 'Confirmar venta' })).toBeDisabled()
    expect(api.registrarVenta).not.toHaveBeenCalled()
  },
)

describe('Accesibilidad · RegistrarVenta', () => {
  it('asocia cliente y método de pago a un nombre accesible', async () => {
    await renderForm()
    expect(screen.getByRole('combobox', { name: 'Cliente de tu cartera' })).toBeInTheDocument()
    expect(screen.getByLabelText('Método de pago')).toBeInTheDocument()
  })
})

it('A1-12 · cliente inválido conserva nombre, descripción y foco RHF', async () => {
  await renderForm()
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  await screen.findByText('Selecciona un cliente')
  const campo = screen.getByRole('combobox', { name: 'Cliente de tu cartera', exact: true })
  expect(campo).toHaveAttribute('aria-invalid', 'true')
  expect(campo).toHaveClass('border-red-400')
  expect(document.getElementById(campo.getAttribute('aria-describedby')!)).toHaveTextContent('Selecciona un cliente')
  expect(campo).toHaveFocus()
})

it.each(['sin carga', 'sin clientes', 'administrador'] as const)('UX-06/A1-17 · explica y bloquea %s antes de enviar', async (caso) => {
  setup()
  if (caso === 'sin carga') vi.mocked(api.obtenerCargaVendedor).mockResolvedValue([])
  if (caso === 'sin clientes') vi.mocked(api.obtenerClientesRuta).mockResolvedValue([])
  renderWithProviders(<RegistrarVenta />, { perfil: makePerfil({ id: 'vendedor-1', rol: caso === 'administrador' ? 'administrador' : 'vendedor' }) })
  const motivo = await screen.findByText(caso === 'sin carga' ? /pídela a bodega/i : caso === 'sin clientes' ? /crea un cliente para continuar/i : /administrador.*venta.*vendedor/i)
  const boton = screen.getByRole('button', { name: 'Confirmar venta' })
  expect(boton).toBeDisabled()
  expect(boton.getAttribute('aria-describedby')?.split(' ')).toContain(motivo.id)
  expect(api.registrarVenta).not.toHaveBeenCalled()
})

it('A1-13 · Reintentar recupera lecturas sin reenviar ventas y conserva observaciones', async () => {
  setup()
  vi.mocked(api.obtenerClientesRuta).mockRejectedValueOnce(new Error('fallo')).mockResolvedValue(CLIENTES)
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  await screen.findByRole('alert')
  fireEvent.change(screen.getByLabelText('Observaciones'), { target: { value: 'Pedido pendiente' } })
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  await screen.findByRole('option', { name: 'Doña María' })
  expect(screen.getByLabelText('Observaciones')).toHaveValue('Pedido pendiente')
  expect(api.registrarVenta).not.toHaveBeenCalled()
})

it('UX-05/A1-06 · éxito conserva folio completo y refresca carga una sola vez', async () => {
  await renderForm()
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  elegir('Bidón POL', '2')
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  await screen.findByRole('heading', { name: 'Venta registrada' })
  expect(screen.getByLabelText('Folio de la venta')).toHaveValue('venta-123')
  expect(screen.getByRole('button', { name: 'Registrar otra venta' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
  await waitFor(() => expect(api.obtenerCargaVendedor).toHaveBeenCalledTimes(2))
})

it('UX-05 · si falla el resumen conserva folio y cliente y reintenta sólo la lectura', async () => {
  await renderForm()
  vi.mocked(api.obtenerResumenVenta).mockRejectedValueOnce(new Error('fallo de red'))
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  elegir('Bidón POL', '2')
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  await screen.findByRole('alert')
  expect(screen.getByLabelText('Folio de la venta')).toHaveValue('venta-123')
  expect(screen.getByText('Doña María')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('$ 1.733')).toBeInTheDocument()
  expect(api.registrarVenta).toHaveBeenCalledTimes(1)
  expect(api.obtenerResumenVenta).toHaveBeenCalledTimes(2)
  fireEvent.click(screen.getByRole('button', { name: 'Registrar otra venta' }))
  expect(screen.getByRole('heading', { name: 'Registrar venta' })).toBeInTheDocument()
  expect(screen.getByLabelText('Cliente de tu cartera')).toHaveValue('')
  expect(screen.queryByLabelText('Cantidad de Bidón POL')).not.toBeInTheDocument()
})

it('A1-12 · error de cantidad mantiene nombre e ID al corregir', async () => {
  await renderForm()
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  const cantidad = elegir('Bidón POL', '1001')
  const id = cantidad.id
  expect(cantidad).toHaveAttribute('aria-invalid', 'true')
  expect(document.getElementById(cantidad.getAttribute('aria-describedby')!)).toHaveTextContent('Excede tu carga')
  fireEvent.change(cantidad, { target: { value: '2' } })
  expect(cantidad.id).toBe(id)
  expect(cantidad).toHaveAttribute('aria-invalid', 'false')
  expect(cantidad).not.toHaveAttribute('aria-describedby')
})

it('A1-13 · recuperar productos conserva el borrador y las observaciones escritas durante el fallo', async () => {
  setup()
  vi.mocked(api.obtenerProductosVenta).mockRejectedValueOnce(new Error('fallo')).mockResolvedValue(PRODUCTOS)
  sessionStorage.setItem('ondina:draft-registrar-venta:vendedor-1', JSON.stringify({ clienteId: 'c1', metodoPago: 'efectivo', descuento: 0, detalles: [{ productoId: 'p1', cantidad: 7, precioUnitario: 1000 }] }))
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  await screen.findByRole('alert')
  fireEvent.change(screen.getByLabelText('Observaciones'), { target: { value: 'Conservar al reintentar' } })
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByLabelText('Cantidad de Bidón POL')).toHaveValue('7')
  expect(screen.getByLabelText('Cliente de tu cartera')).toHaveValue('c1')
  expect(screen.getByLabelText('Observaciones')).toHaveValue('Conservar al reintentar')
  expect(api.registrarVenta).not.toHaveBeenCalled()
})

it('FX2 R4-01 · restaura el cliente cuando las opciones del borrador llegan tarde', async () => {
  setup()
  let resolver!: (value: typeof CLIENTES) => void
  vi.mocked(api.obtenerClientesRuta).mockReturnValueOnce(new Promise(r => { resolver = r }))
  sessionStorage.setItem('ondina:draft-registrar-venta:vendedor-1', JSON.stringify({ clienteId: 'c1', metodoPago: 'efectivo', descuento: 0, observaciones: 'Restaurado', detalles: [{ productoId: 'p1', cantidad: 2, precioUnitario: 1000 }] }))
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  resolver(CLIENTES)
  await screen.findByRole('option', { name: 'Doña María' })
  expect(screen.getByLabelText('Cliente de tu cartera')).toHaveValue('c1')
})

it('FX2 R4-01 · cliente ausente del catálogo se limpia y avisa sin enviarlo oculto', async () => {
  setup()
  sessionStorage.setItem('ondina:draft-registrar-venta:vendedor-1', JSON.stringify({ clienteId: 'retirado', metodoPago: 'efectivo', descuento: 0, detalles: [{ productoId: 'p1', cantidad: 2, precioUnitario: 1000 }] }))
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  await screen.findByText(/El cliente del borrador ya no está disponible/)
  expect(screen.getByLabelText('Cliente de tu cartera')).toHaveValue('')
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  expect(api.registrarVenta).not.toHaveBeenCalled()
})

it('#140 · el vendedor no ve el campo de descuento', async () => {
  await renderForm()
  expect(screen.queryByLabelText('Descuento (CLP)')).not.toBeInTheDocument()
})

it('FX2 R4-02 · total cero por precio de lista requiere confirmación explícita', async () => {
  setup()
  vi.mocked(api.obtenerProductosVenta).mockResolvedValue(PRODUCTOS.map(p => p.id === 'p1' ? { ...p, precio_base: 0 } : p))
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  await screen.findByRole('button', { name: /^Agregar uno: Bidón POL/ })
  await screen.findByRole('option', { name: 'Doña María' })
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  elegir('Bidón POL', '2')
  await screen.findByText(/El total de la venta es \$0/)
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  const dialogo = await screen.findByRole('dialog', { name: 'Confirmar venta sin cobro' })
  expect(api.registrarVenta).not.toHaveBeenCalled()
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar venta por $0' }))
  await screen.findByRole('heading', { name: 'Venta registrada' })
  expect(api.registrarVenta).toHaveBeenCalledTimes(1)
})

it.each(['vacío','exceso'])('FX2 R4-03 · %s se asocia a cantidad con foco y sin Toast duplicado', async (caso) => {
  await renderForm()
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  const cantidad = elegir('Bidón POL', caso === 'exceso' ? '1001' : '')
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  await waitFor(() => expect(cantidad).toHaveAttribute('aria-invalid', 'true'))
  expect(cantidad).toHaveFocus()
  const mensaje = document.getElementById(cantidad.getAttribute('aria-describedby')!)!
  expect(mensaje).toHaveTextContent(caso === 'vacío' ? 'Agrega al menos un producto' : 'solo tienes 1000')
  expect(screen.queryByRole('button', { name: 'Cerrar notificación' })).not.toBeInTheDocument()
  expect(api.registrarVenta).not.toHaveBeenCalled()
})

it('FX2 R4-04 · enfoca resumen, anuncia copia fallida y devuelve foco al cliente', async () => {
  await renderForm()
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c1' } })
  elegir('Bidón POL', '2')
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar venta' }))
  const titulo = await screen.findByRole('heading', { name: 'Venta registrada' })
  await waitFor(() => expect(titulo).toHaveFocus())
  expect(screen.getByRole('status')).toHaveTextContent('La venta quedó confirmada')
  vi.stubGlobal('navigator', { ...navigator, clipboard: undefined })
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Copiar folio' }))
    expect(await screen.findByText(/No se pudo copiar el folio/)).toHaveAttribute('role','status')
  } finally { vi.unstubAllGlobals() }
  fireEvent.click(screen.getByRole('button', { name: 'Registrar otra venta' }))
  await waitFor(() => expect(screen.getByLabelText('Cliente de tu cartera')).toHaveFocus())
})

it('FX2 R4-05 · administrador no puede editar los campos del formulario', async () => {
  setup()
  renderWithProviders(<RegistrarVenta />, { perfil: makePerfil({ rol: 'administrador' }) })
  await screen.findByText(/El administrador consulta la gestión de ventas/)
  expect(screen.getByLabelText('Cliente de tu cartera')).toBeDisabled()
  expect(screen.getByLabelText('Observaciones')).toBeDisabled()
  expect(await screen.findByRole('button', { name: /^Agregar uno: Bidón POL/ })).toBeDisabled()
})

it('la barra fija de total no tapa los campos ni los botones al enfocarlos', async () => {
  await renderForm()
  expect(screen.getByLabelText('Observaciones').closest('form')).toHaveClass('pb-28', '[&_input]:scroll-mb-28', '[&_button]:scroll-mb-28')
})

it('#139/#150 · el precio sigue la lista del cliente elegido y el vendedor no puede cambiarlo', async () => {
  setup()
  vi.mocked(api.obtenerProductosVenta).mockResolvedValue(PRODUCTOS.map(p => p.id === 'p1' ? { ...p, precio_mayor: 800 } : p))
  vi.mocked(api.obtenerClientesRuta).mockResolvedValue([...CLIENTES, { ...CLIENTES[0], id: 'c2', nombre: 'Distribuidora Norte', tipo: 'mayorista' }])
  renderWithProviders(<RegistrarVenta />, { perfil: PERFIL })
  await screen.findByRole('option', { name: 'Distribuidora Norte' })
  fireEvent.click(await screen.findByRole('button', { name: /^Agregar uno: Bidón POL/ }))
  const linea = screen.getByTestId('linea-producto-venta')
  expect(linea).toHaveTextContent('$ 1.000 c/u')
  fireEvent.change(screen.getByLabelText('Cliente de tu cartera'), { target: { value: 'c2' } })
  await waitFor(() => expect(linea).toHaveTextContent('$ 800 c/u'))
  expect(boton('Bidón POL')).toHaveTextContent('$ 800')
  expect(screen.queryByLabelText(/Precio unitario/)).not.toBeInTheDocument()
})
