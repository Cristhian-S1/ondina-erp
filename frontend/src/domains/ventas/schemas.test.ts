import { describe, expect, it } from 'vitest'
import { crearClienteSchema, crearGastoSchema, registrarVentaSchema } from './schemas'

describe('HU-02 · crearClienteSchema', () => {
  it('rechaza cuando falta el nombre', () => {
    const res = crearClienteSchema.safeParse({
      direccion: 'Calle 1',
      vendedor_id: 'user-1',
    })
    expect(res.success).toBe(false)
  })

  it('asume tipo minorista por defecto cuando todo es válido', () => {
    const res = crearClienteSchema.safeParse({
      nombre: 'Doña María',
      direccion: 'Calle 1',
      telefono: '555',
      rut: '12.345.678-5', nombre_local: 'Almacén', nombre_dueno: 'María', dias_visita: ['lun'], bidones_en_cliente: 0, latitud: null, longitud: null,
      vendedor_id: 'user-1',
    })
    expect(res.success).toBe(true)
    if (res.success) expect(res.data.tipo).toBe('minorista')
  })
})

describe('HU-07 · crearGastoSchema', () => {
  it('rechaza monto menor o igual a 0', () => {
    const res = crearGastoSchema.safeParse({ tipo: 'otra', monto: 0, motivo: 'Algo' })
    expect(res.success).toBe(false)
  })

  it('acepta un gasto válido', () => {
    const res = crearGastoSchema.safeParse({ tipo: 'combustible', monto: 5000, motivo: 'Bencina' })
    expect(res.success).toBe(true)
  })
})

describe('HU-01 · registrarVentaSchema', () => {
  it('exige cliente, al menos un detalle y método', () => {
    const res = registrarVentaSchema.safeParse({
      clienteId: '',
      metodoPago: 'efectivo',
      descuento: 0,
      detalles: [],
    })
    expect(res.success).toBe(false)
  })

  it('acepta una venta válida con un detalle', () => {
    const res = registrarVentaSchema.safeParse({
      clienteId: 'cli-1',
      metodoPago: 'transferencia',
      descuento: 500,
      observaciones: '',
      detalles: [
        { productoId: 'p-1', cantidad: 2, precioUnitario: 1000 },
      ],
    })
    expect(res.success).toBe(true)
  })

  it('acepta cantidad 0 (se filtra en onSubmit, no en validación)', () => {
    const res = registrarVentaSchema.safeParse({
      clienteId: 'cli-1',
      metodoPago: 'efectivo',
      descuento: 0,
      detalles: [
        { productoId: 'p-1', cantidad: 0, precioUnitario: 1000 },
      ],
    })
    expect(res.success).toBe(true)
  })

  it('rechaza cantidad negativa', () => {
    const res = registrarVentaSchema.safeParse({
      clienteId: 'cli-1',
      metodoPago: 'efectivo',
      descuento: 0,
      detalles: [
        { productoId: 'p-1', cantidad: -1, precioUnitario: 1000 },
      ],
    })
    expect(res.success).toBe(false)
  })

  it('rechaza precio negativo', () => {
    const res = registrarVentaSchema.safeParse({
      clienteId: 'cli-1',
      metodoPago: 'efectivo',
      descuento: 0,
      detalles: [
        { productoId: 'p-1', cantidad: 1, precioUnitario: -100 },
      ],
    })
    expect(res.success).toBe(false)
  })
})
describe('HU-05 / HU-06 · registrarVentaSchema', () => {
  const base = { clienteId: 'c1', metodoPago: 'efectivo', descuento: 0, detalles: [{ productoId: 'p1', cantidad: 2, precioUnitario: 1000 }] }

  it('defaults received containers to 0 and the document to none', () => {
    const r = registrarVentaSchema.parse(base)
    expect(r.detalles[0].envasesRecibidos).toBe(0)
    expect(r.tipoDocumento).toBe('')
  })

  it('accepts a boleta with a numeric folio and trims it', () => {
    const r = registrarVentaSchema.parse({ ...base, tipoDocumento: 'boleta', folioDocumento: ' 1234 ' })
    expect(r.folioDocumento).toBe('1234')
  })

  it('requires a numeric folio when a document type is chosen', () => {
    const r = registrarVentaSchema.safeParse({ ...base, tipoDocumento: 'factura', folioDocumento: '12-A' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(['folioDocumento'])
  })

  it('requires the document type when a folio is written', () => {
    const r = registrarVentaSchema.safeParse({ ...base, folioDocumento: '55' })
    expect(r.error?.issues[0].path).toEqual(['tipoDocumento'])
  })

  it('rejects negative received containers', () => {
    expect(registrarVentaSchema.safeParse({ ...base, detalles: [{ ...base.detalles[0], envasesRecibidos: -1 }] }).success).toBe(false)
  })
})

describe('#141 · ficha del cliente', () => {
  const base = { nombre: 'A', direccion: 'B', telefono: '555', nombre_local: 'L', nombre_dueno: 'D', dias_visita: ['lun'], bidones_en_cliente: '3', latitud: null, longitud: null, vendedor_id: 'v' }
  it('exige RUT válido, días de visita y bidones no negativos', () => {
    expect(crearClienteSchema.safeParse({ ...base, rut: '12.345.678-9' }).success).toBe(false)
    expect(crearClienteSchema.safeParse({ ...base, rut: '12.345.678-5', dias_visita: [] }).success).toBe(false)
    expect(crearClienteSchema.safeParse({ ...base, rut: '12.345.678-5', bidones_en_cliente: '-1' }).success).toBe(false)
    const ok = crearClienteSchema.safeParse({ ...base, rut: '12.345.678-5' })
    expect(ok.success && ok.data.bidones_en_cliente).toBe(3)
  })
})
