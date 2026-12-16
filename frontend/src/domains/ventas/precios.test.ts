import { expect, it } from 'vitest'
import { precioParaCliente } from './precios'

const BIDON = { precio_base: 1500, precio_mayor: 1000, precio_departamento: 2000 }

it('#139 · elige el precio según el tipo de cliente', () => {
  expect(precioParaCliente(BIDON, 'mayorista')).toBe(1000)
  expect(precioParaCliente(BIDON, 'departamento')).toBe(2000)
  expect(precioParaCliente(BIDON, 'minorista')).toBe(1500)
  expect(precioParaCliente(BIDON, null)).toBe(1500)
})

it('#139 · sin precio de lista usa el precio por unidad', () => {
  expect(precioParaCliente({ ...BIDON, precio_mayor: null }, 'mayorista')).toBe(1500)
})
