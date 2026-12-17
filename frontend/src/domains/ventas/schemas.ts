import { z } from 'zod'
import { rutValido } from './rut'

// --- HU-02: registrar cliente ---
export const tipoClienteEnum = z.enum(['mayorista', 'minorista', 'ocasional', 'departamento'])

export const DIAS_VISITA = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const

// #141: ficha completa. La ubicación la exige la página al vendedor (la toma en terreno).
export const crearClienteSchema = z.object({
  nombre: z.string().min(1, 'Ingresa el nombre').max(120, 'Máximo 120 caracteres'),
  direccion: z.string().min(1, 'Ingresa la dirección').max(200, 'Máximo 200 caracteres'),
  telefono: z.string().trim().min(1, 'Ingresa el teléfono').max(30, 'Máximo 30 caracteres'),
  rut: z.string().trim().min(1, 'Ingresa el RUT').refine(rutValido, 'RUT no válido (ej.: 12.345.678-5)'),
  nombre_local: z.string().trim().min(1, 'Falta el nombre del local').max(120, 'Máximo 120 caracteres'),
  nombre_dueno: z.string().trim().min(1, 'Falta el nombre del dueño').max(120, 'Máximo 120 caracteres'),
  dias_visita: z.array(z.enum(DIAS_VISITA)).min(1, 'Elige al menos un día de visita'),
  bidones_en_cliente: z.coerce.number().int('Usa un número entero').min(0, 'No puede ser negativo').max(10000, 'Máximo 10.000'),
  latitud: z.number().min(-90).max(90).nullable(),
  longitud: z.number().min(-180).max(180).nullable(),
  numero_local: z
    .string()
    .max(50, 'Máximo 50 caracteres')
    .optional()
    .or(z.literal('')),
  tipo: tipoClienteEnum.default('minorista'),
  vendedor_id: z.string().min(1, 'Selecciona un vendedor'),
})

export type CrearClienteInput = z.infer<typeof crearClienteSchema>
export type CrearClienteForm = z.input<typeof crearClienteSchema>

// Helper para parsear "1.000" -> 1000 en inputs con formato miles vivo
function parseMilesInput(val: unknown): number {
  if (typeof val === 'string') {
    const t = val.trim()
    if (t === '') return 0
    const sinPuntos = t.replace(/\./g, '')
    const soloNumerico = sinPuntos.replace(/[^\d-]/g, '')
    if (soloNumerico === '' || soloNumerico === '-') return 0
    const n = Number(soloNumerico)
    return Number.isNaN(n) ? 0 : n
  }
  if (typeof val === 'number') return val
  return 0
}

// --- HU-07: registrar gasto extra ---
export const tipoGastoEnum = z.enum(['combustible', 'averia', 'otra'])

export const crearGastoSchema = z.object({
  tipo: tipoGastoEnum.default('otra'),
  monto: z.preprocess(parseMilesInput, z.number('Ingresa un monto').positive('El monto debe ser mayor a 0')),
  motivo: z.string().min(1, 'Ingresa el motivo').max(300, 'Máximo 300 caracteres'),
})

export type CrearGastoInput = z.infer<typeof crearGastoSchema>
export type CrearGastoForm = z.input<typeof crearGastoSchema>

// --- HU-01: registrar venta ---
export const metodoPagoEnum = z.enum(['efectivo', 'transferencia'])

export const detalleVentaSchema = z.object({
  productoId: z.string().min(1, 'Selecciona un producto'),
  cantidad: z.preprocess(parseMilesInput, z.number().int('Debe ser un entero').min(0, 'La cantidad no puede ser negativa')),
  precioUnitario: z.preprocess(parseMilesInput, z.number().min(0, 'El precio no puede ser negativo')),
  envasesRecibidos: z.preprocess(parseMilesInput, z.number().int('Debe ser un entero').min(0, 'Los envases no pueden ser negativos')),
})

// Base sin refinamientos para que el borrador pueda extenderla (Zod 4 no extiende objetos refinados).
export const registrarVentaBaseSchema = z.object({
  clienteId: z.string().min(1, 'Selecciona un cliente'),
  metodoPago: metodoPagoEnum,
  descuento: z.preprocess(parseMilesInput, z.number().min(0, 'El descuento no puede ser negativo').default(0)),
  observaciones: z
    .string()
    .max(500, 'Máximo 500 caracteres')
    .optional()
    .or(z.literal('')),
  detalles: z.array(detalleVentaSchema).min(1, 'Agrega al menos un producto'),
  tipoDocumento: z.enum(['', 'boleta', 'factura']).default(''),
  folioDocumento: z.string().trim().default(''),
})

export const registrarVentaSchema = registrarVentaBaseSchema.superRefine((venta, ctx) => {
  if (venta.tipoDocumento && !/^\d{1,18}$/.test(venta.folioDocumento)) {
    ctx.addIssue({ code: 'custom', path: ['folioDocumento'], message: venta.folioDocumento ? 'El folio debe tener solo números (máximo 18)' : 'Ingresa el folio del documento' })
  }
  if (!venta.tipoDocumento && venta.folioDocumento) {
    ctx.addIssue({ code: 'custom', path: ['tipoDocumento'], message: 'Indica si es boleta o factura' })
  }
})

export type RegistrarVentaForm = z.infer<typeof registrarVentaSchema>
export type RegistrarVentaFormInput = z.input<typeof registrarVentaSchema>