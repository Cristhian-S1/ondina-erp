import type { Producto } from '../../types'

type ConPrecios = Pick<Producto, 'precio_base'> & Partial<Pick<Producto, 'precio_mayor' | 'precio_departamento'>>

// #139: wholesale customers pay precio_mayor, apartment customers precio_departamento;
// an empty list price falls back to the unit price (precio_base).
export function precioParaCliente(producto: ConPrecios, tipoCliente?: string | null): number {
  const especial = tipoCliente === 'mayorista' ? producto.precio_mayor
    : tipoCliente === 'departamento' ? producto.precio_departamento
    : null
  return Number(especial ?? producto.precio_base)
}
