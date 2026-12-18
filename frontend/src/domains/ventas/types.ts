// Tipos del dominio de ventas. Reusa los tipos generados desde Supabase en
// `types/database-generated.types.ts` cuando aplique, y define aquí los DTO
// que consume la UI.

import type { Database } from '../../types/database-generated.types'
import type { Producto, TipoEmpaque } from '../../types'

export type TipoCliente = 'mayorista' | 'minorista' | 'ocasional' | 'departamento'
export type MetodoPago = 'efectivo' | 'transferencia'
export type TipoGasto = 'combustible' | 'averia' | 'otra'

export type ClienteRow = Database['public']['Tables']['clientes']['Row']

export type Cliente = ClienteRow

export interface ClienteCartera {
  id: string
  nombre: string
  telefono: string | null
  direccion: string
  numero_local: string | null
  tipo: string
  activo: boolean
  creado_en: string
  rut: string | null
  nombre_local: string | null
  nombre_dueno: string | null
  latitud: number | null
  longitud: number | null
  dias_visita: string[]
  bidones_en_cliente: number
}

export interface Comodato {
  id: string
  cliente_id: string
  descripcion: string
  cantidad: number
  entregado_en: string
  retirado_en: string | null
  motivo_retiro: string | null
}

export type CargaVendedorRow = Database['public']['Tables']['carga_vendedor']['Row']

export interface CargaVendedor extends CargaVendedorRow {
  producto: Pick<Producto, 'id' | 'nombre' | 'tipo' | 'precio_base'> | null
}

export type GastoExtra = Database['public']['Tables']['gastos_extras']['Row']

export interface ProductoVenta extends Producto {
  tipo_empaque: Pick<TipoEmpaque, 'id' | 'nombre' | 'categoria'> | null
}

// Payload del detalle que se envía como JSONB a `registrar_venta`.
export interface DetalleVentaInput {
  producto_id: string
  cantidad: number
  precio_unitario: number
  envases_recibidos: number
}

// Draft de detalle del formulario. envasesRecibidos son los bidones vacíos que el cliente entrega
// en la venta (HU-05): no suman stock de planta hasta que bodega registra la devolución (HU-28).
export interface DetalleVentaDraft {
  productoId: string
  cantidad: number
  precioUnitario: number
  envasesRecibidos: number
}

// HU-06 (opción A): referencia a una boleta o factura emitida fuera de Ondina.
export type TipoDocumento = 'boleta' | 'factura'

export interface BidonesVaciosDia {
  tipo_empaque_id: string
  empaque_nombre: string
  cantidad: number
}

export interface RegistrarVentaArgs {
  p_cliente_id: string
  p_metodo_pago: MetodoPago
  p_detalles: DetalleVentaInput[]
  p_descuento: number
  p_observaciones: string | undefined
  p_tipo_documento: TipoDocumento | undefined
  p_folio_documento: string | undefined
}