import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mock del cliente Supabase compartido para los servicios del dominio.
const mock = vi.hoisted(() => {
  let readResult: { data: unknown[] | null; error: { message: string } | null; count: number | null } = { data: [], error: null, count: 0 }
  const query = {
    select: vi.fn(() => query), eq: vi.fn(() => query), order: vi.fn(() => query),
    gte: vi.fn(() => query), lt: vi.fn(() => query),
    returns: () => Promise.resolve(readResult),
    then: (resolve: (value: typeof readResult) => unknown) => Promise.resolve(readResult).then(resolve),
  }
  let insertResult: { error: { message: string } | null } = { error: null }
  let rpcResult: { data: unknown; error: { message: string; code?: string } | null } = {
    data: 'venta-uuid',
    error: null,
  }
  const insertSpy = vi.fn()
  const rpcSpy = vi.fn()
  return {
    supabase: {
      from: vi.fn(() => ({
        ...query,
        insert: (payload: unknown) => {
          insertSpy(payload)
          return Promise.resolve(insertResult)
        },
      })),
      rpc: vi.fn((fn: string, args: unknown) => {
        rpcSpy(fn, args)
        if (fn === 'contar_ventas_jornada') return Promise.resolve({ data: readResult.count, error: readResult.error })
        return Promise.resolve(rpcResult)
      }),
    },
    insertSpy,
    selectSpy: query.select,
    rpcSpy,
    setResumen: (data: unknown[] | null) => { readResult = { data, error: null, count: null } },
    setReadResult: (error: boolean) => { readResult = { data: null, error: error ? { message: 'private SQL detail' } : null, count: null } },
    reset: () => {
      readResult = { data: [], error: null, count: 0 }
      insertResult = { error: null }
      rpcResult = { data: 'venta-uuid', error: null }
      insertSpy.mockClear()
      rpcSpy.mockClear()
    },
    setInsertError: (msg: string) => {
      insertResult = { error: { message: msg } }
    },
    setRpcError: (msg: string) => {
      rpcResult = { data: null, error: { message: msg, code: 'P0001' } }
    },
  }
})

vi.mock('@/lib/supabase', () => ({ supabase: mock.supabase }))

import { obtenerResumenVenta, crearCliente, crearGasto, registrarVenta, obtenerClientesRuta, obtenerVendedoresSucursal, obtenerProductosVenta, obtenerCargaVendedor, obtenerGastosHoy, obtenerMiComision, obtenerCantidadVentasJornada, obtenerRankingVendedores } from './api'
import type { Perfil } from '@/types'

const perfil: Perfil = {
  id: 'user-1',
  sucursal_id: 'suc-1',
  nombres: 'Ana',
  apellidos: 'López',
  rut: null,
  telefono: null,
  rol: 'vendedor',
  activo: true,
  creado_en: '2026-01-01T00:00:00Z',
}

beforeEach(() => mock.reset())

describe('HU-02 · crearCliente', () => {
  it('inserta con vendedor_id igual al auth.uid() del vendedor', async () => {
    const res = await crearCliente({
      nombre: 'Doña María',
      direccion: 'Calle 1',
      telefono: null,
      numero_local: null,
      tipo: 'minorista',
      rut: '12.345.678-5', nombre_local: 'Almacén', nombre_dueno: 'María', dias_visita: ['lun'], bidones_en_cliente: 0, latitud: null, longitud: null,
      vendedor_id: perfil.id,
      sucursal_id: perfil.sucursal_id ?? '',
      creado_por: perfil.id,
    })
    expect(res.error).toBeNull()
    expect(mock.insertSpy).toHaveBeenCalledTimes(1)
    const payload = mock.insertSpy.mock.calls[0][0] as { vendedor_id: string }
    expect(payload.vendedor_id).toBe(perfil.id)
  })
})

describe('HU-07 · crearGasto', () => {
  it('inserta el gasto con tipo, monto y motivo', async () => {
    const res = await crearGasto({
      id: 'g-1',
      comprobante_url: null,
      tipo: 'combustible',
      monto: 5000,
      motivo: 'Bencina',
      vendedor_id: perfil.id,
      sucursal_id: perfil.sucursal_id ?? '',
      creado_por: perfil.id,
    })
    expect(res.error).toBeNull()
    const payload = mock.insertSpy.mock.calls[0][0] as {
      tipo: string; monto: number; motivo: string; comprobante_url: string | null
    }
    expect(payload.tipo).toBe('combustible')
    expect(payload.monto).toBe(5000)
    expect(payload.comprobante_url).toBeNull()
  })
})

describe('HU-01 · registrarVenta', () => {
  it('devuelve el id de la venta creada', async () => {
    const res = await registrarVenta({
      p_cliente_id: 'cli-1',
      p_metodo_pago: 'efectivo',
      p_detalles: [{ producto_id: 'p-1', cantidad: 2, precio_unitario: 1000, envases_recibidos: 0 }],
      p_descuento: 0,
      p_observaciones: undefined,
      p_idempotency_key: 'key-venta',
    })
    expect(res.id).toBe('venta-uuid')
    expect(res.error).toBeNull()
    expect(mock.rpcSpy).toHaveBeenCalledWith('registrar_venta', expect.objectContaining({ p_cliente_id: 'cli-1', p_idempotency_key: 'key-venta' }))
  })

  it('traduce el error de carga insuficiente al español', async () => {
    mock.setRpcError('Carga insuficiente del vendedor para el producto p-1')
    const res = await registrarVenta({
      p_cliente_id: 'cli-1',
      p_metodo_pago: 'efectivo',
      p_detalles: [{ producto_id: 'p-1', cantidad: 99, precio_unitario: 1000, envases_recibidos: 0 }],
      p_descuento: 0,
      p_observaciones: undefined,
      p_idempotency_key: 'key-venta-insuficiente',
    })
    expect(res.id).toBeNull()
    expect(res.error).toBe('No tienes carga suficiente de uno de los productos.')
  })
})

describe('FE-05 · lecturas de ventas', () => {
  const lecturas = [
    ['clientes', () => obtenerClientesRuta(perfil)],
    ['vendedores', () => obtenerVendedoresSucursal('suc-1')],
    ['productos', () => obtenerProductosVenta()],
    ['carga', () => obtenerCargaVendedor(perfil)],
    ['gastos', () => obtenerGastosHoy(perfil)],
    ['comisión', () => obtenerMiComision(perfil.id)],
    ['ranking', () => obtenerRankingVendedores('2026-01')],
  ] as const

  // Sin el alias, PostgREST responde `tipos_empaque` y la venta nunca pide los vacíos recibidos (HU-05).
  it('pide el empaque del producto con el nombre que lee la venta', async () => {
    await obtenerProductosVenta()
    expect(mock.selectSpy).toHaveBeenLastCalledWith(expect.stringContaining('tipo_empaque:tipos_empaque('))
  })

  it.each(lecturas)('propaga un mensaje seguro si falla %s', async (_nombre, leer) => {
    mock.setReadResult(true)
    await expect(leer()).rejects.toThrow(/^No fue posible/)
    await expect(leer()).rejects.not.toThrow('private SQL detail')
  })

  it.each(lecturas)('retorna [] para una lectura vacía real de %s', async (_nombre, leer) => {
    mock.setReadResult(false)
    await expect(leer()).resolves.toEqual([])
  })

  it('propaga el error de conteo en lugar de mostrar cero ventas', async () => {
    mock.setReadResult(true)
    await expect(obtenerCantidadVentasJornada(perfil.id)).rejects.toThrow('No fue posible')
  })
})

it('B3 · asks SQL for Santiago jornada without a browser-derived UTC range', async () => {
  mock.reset()
  const count = await obtenerCantidadVentasJornada('user-1')
  expect(count).toBe(0)
  expect(mock.rpcSpy).toHaveBeenCalledWith('contar_ventas_jornada', { p_vendedor_id: 'user-1' })
})


it('UX-05 · lee sólo id y total de la venta confirmada', async () => {
  mock.setResumen([{ id: 'venta-uuid', total: 1733 }])
  expect(await obtenerResumenVenta('venta-uuid')).toEqual({ id: 'venta-uuid', total: 1733 })
})
it.each([true, false])('UX-05 · error o venta invisible no se confunde con total cero (%s)', async (error) => {
  mock.setReadResult(error)
  await expect(obtenerResumenVenta('no-visible')).rejects.toThrow('No fue posible cargar el resumen de la venta. Inténtalo de nuevo.')
})
