import { rangoPagina } from '../../lib/paginacion'
import type { Pagina } from '../../lib/paginacion'
import { normalizarRut } from './rut'
import { esFalloDeRed } from './colaVentas'
// Servicios de Supabase del módulo de ventas. Único punto que importa el
// cliente compartido: los hooks consumen estas funciones, no al cliente directo.

import { supabase } from '../../lib/supabase'
import { mensajeErrorSupabase } from '../../lib/errors'
import type { Json } from '../../types/database-generated.types'
import type { Perfil } from '../../types'
import type {
  BidonesVaciosDia,
  CargaVendedor,
  ClienteCartera,
  Comodato,
  GastoExtra,
  ProductoVenta,
  RegistrarVentaArgs,
} from './types'

// --- HU-04: clientes de la ruta ---
export async function obtenerClientesRuta(perfil: Perfil, sucursalSeleccionada?: string, vendedorSeleccionado?: string): Promise<ClienteCartera[]> {
  try {
    const esAdmin = perfil.rol === 'administrador'
    const sucursalId = esAdmin ? sucursalSeleccionada : perfil.sucursal_id
    const vendedorId = esAdmin ? vendedorSeleccionado : perfil.id
    if (esAdmin && (!sucursalId || !vendedorId)) return []
    let consulta = supabase
      .from('clientes')
      .select(
        'id, nombre, telefono, direccion, numero_local, tipo, activo, creado_en, rut, nombre_local, nombre_dueno, latitud, longitud, dias_visita, bidones_en_cliente',
      )
      .eq('vendedor_id', vendedorId ?? perfil.id)
      .eq('activo', true)
    if (sucursalId) consulta = consulta.eq('sucursal_id', sucursalId)
    const { data, error } = await consulta.order('nombre', { ascending: true }).returns<ClienteCartera[]>()
    if (error) throw new Error('No fue posible cargar los clientes de tu ruta. Inténtalo de nuevo.')
    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

export async function obtenerPaginaClientes(perfil: Perfil, sucursalSeleccionada?: string, vendedorSeleccionado?: string, pagina = 1): Promise<Pagina<ClienteCartera>> {
  try {
    const esAdmin = perfil.rol === 'administrador'
    const sucursalId = esAdmin ? sucursalSeleccionada : perfil.sucursal_id
    const vendedorId = esAdmin ? vendedorSeleccionado : perfil.id
    if (!sucursalId || !vendedorId) return { filas: [], total: 0 }
    const { data, count, error } = await supabase.from('clientes')
      .select('id, nombre, telefono, direccion, numero_local, tipo, activo, creado_en, rut, nombre_local, nombre_dueno, latitud, longitud, dias_visita, bidones_en_cliente', { count: 'exact' })
      .eq('sucursal_id', sucursalId).eq('vendedor_id', vendedorId).eq('activo', true)
      .order('nombre', { ascending: true }).order('id', { ascending: true })
      .range(...rangoPagina(pagina)).returns<ClienteCartera[]>()
    if (error) throw new Error('No fue posible cargar los clientes de tu ruta. Inténtalo de nuevo.')
    return { filas: data ?? [], total: count ?? 0 }
  } catch (error: unknown) { throw new Error(mensajeErrorSupabase(error), { cause: error }) }
}

// --- #142: visitas sin compra ---
export async function registrarVisitaSinCompra(clienteId: string, motivo: string, observacion: string): Promise<void> {
  const { error } = await supabase.rpc('registrar_visita_sin_compra', {
    p_cliente_id: clienteId, p_motivo: motivo, p_observacion: observacion.trim() || undefined,
  })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
}

// --- #143: pedidos por teléfono o WhatsApp ---
export interface Pedido {
  id: string
  canal: 'telefono' | 'whatsapp' | 'presencial'
  detalle: string
  estado: 'pendiente' | 'entregado' | 'cancelado'
  motivo_cierre: string | null
  creado_en: string
  cerrado_en: string | null
  cliente: { nombre: string; direccion: string; telefono: string | null } | null
  vendedor: { nombres: string; apellidos: string } | null
}

// Pending orders plus those closed in the last 7 days; RLS limits rows to the caller's scope.
export async function obtenerPedidos(sucursalId?: string): Promise<Pedido[]> {
  const desde = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  let consulta = supabase.from('pedidos')
    .select('id, canal, detalle, estado, motivo_cierre, creado_en, cerrado_en, cliente:clientes(nombre, direccion, telefono), vendedor:perfiles!pedidos_vendedor_id_fkey(nombres, apellidos)')
    .or(`estado.eq.pendiente,creado_en.gte.${desde}`)
  if (sucursalId) consulta = consulta.eq('sucursal_id', sucursalId)
  const { data, error } = await consulta.order('creado_en', { ascending: false }).limit(200).returns<Pedido[]>()
  if (error) throw new Error('No fue posible cargar los pedidos. Inténtalo de nuevo.', { cause: error })
  return data ?? []
}

export async function registrarPedido(clienteId: string, canal: string, detalle: string, vendedorId?: string): Promise<void> {
  const { error } = await supabase.rpc('registrar_pedido', {
    p_cliente_id: clienteId, p_canal: canal, p_detalle: detalle.trim(), p_vendedor_id: vendedorId || undefined,
  })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
}

export async function cerrarPedido(pedidoId: string, entregado: boolean, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('cerrar_pedido', { p_pedido_id: pedidoId, p_entregado: entregado, p_motivo: motivo?.trim() || undefined })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
}

// --- HU-02: crear cliente ---
export interface CrearClientePayload {
  nombre: string
  direccion: string
  telefono: string | null
  numero_local: string | null
  tipo: string
  rut: string
  nombre_local: string
  nombre_dueno: string
  dias_visita: string[]
  bidones_en_cliente: number
  latitud: number | null
  longitud: number | null
  vendedor_id: string
  sucursal_id: string
  creado_por: string
}

export async function crearCliente(
  payload: CrearClientePayload,
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase.from('clientes').insert({
      nombre: payload.nombre,
      direccion: payload.direccion,
      telefono: payload.telefono || null,
      numero_local: payload.numero_local || null,
      tipo: payload.tipo,
      rut: normalizarRut(payload.rut) || null,
      nombre_local: payload.nombre_local,
      nombre_dueno: payload.nombre_dueno,
      dias_visita: payload.dias_visita,
      bidones_en_cliente: payload.bidones_en_cliente,
      latitud: payload.latitud,
      longitud: payload.longitud,
      vendedor_id: payload.vendedor_id,
      sucursal_id: payload.sucursal_id,
      creado_por: payload.creado_por,
      activo: true,
    })
    return { error: error ? mensajeErrorSupabase(error) : null }
  } catch (error: unknown) {
    return { error: mensajeErrorSupabase(error) }
  }
}

// Vendedores activos de la sucursal (para admin en HU-02).
export async function obtenerVendedoresSucursal(
  sucursalId?: string,
): Promise<Pick<Perfil, 'id' | 'nombres' | 'apellidos'>[]> {
  try {
    if (!sucursalId) return []
    const { data, error } = await supabase
      .from('perfiles')
      .select('id, nombres, apellidos')
      .eq('sucursal_id', sucursalId)
      .eq('rol', 'vendedor')
      .eq('activo', true)
      .order('nombres')
      .returns<Pick<Perfil, 'id' | 'nombres' | 'apellidos'>[]>()
    if (error) throw new Error('No fue posible cargar los vendedores. Inténtalo de nuevo.')
    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

// --- HU-01: productos para el formulario de venta ---
export async function obtenerProductosVenta(): Promise<ProductoVenta[]> {
  try {
    const { data, error } = await supabase
      .from('productos')
      .select(
        'id, nombre, tipo, tipo_empaque_id, precio_base, precio_mayor, precio_departamento, activo, creado_en, tipo_empaque:tipos_empaque(id, nombre, categoria)',
      )
      .eq('activo', true)
      .order('nombre')
      .returns<ProductoVenta[]>()
    if (error) throw new Error('No fue posible cargar los productos para la venta. Inténtalo de nuevo.')
    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

// --- HU-03: carga del vendedor ---
export async function obtenerCargaVendedor(perfil: Perfil): Promise<CargaVendedor[]> {
  try {
    const { data, error } = await supabase
      .from('carga_vendedor')
      .select(
        'producto_id, vendedor_id, cantidad, modificado_en, producto:productos(id, nombre, tipo, precio_base)',
      )
      .eq('vendedor_id', perfil.id)
      .returns<CargaVendedor[]>()
    if (error) throw new Error('No fue posible cargar tu carga. Inténtalo de nuevo.')
    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

// --- HU-07: gastos del día ---
export async function obtenerGastosHoy(perfil: Perfil): Promise<GastoExtra[]> {
  try {
    const inicio = new Date()
    inicio.setHours(0, 0, 0, 0)
    const fin = new Date(inicio)
    fin.setDate(fin.getDate() + 1)

    const { data, error } = await supabase
      .from('gastos_extras')
      .select('id, tipo, monto, motivo, creado_en, anulado, vendedor_id, sucursal_id, comprobante_url')
      .eq('vendedor_id', perfil.id)
      .gte('creado_en', inicio.toISOString())
      .lt('creado_en', fin.toISOString())
      .order('creado_en', { ascending: false })
      .returns<GastoExtra[]>()
    if (error) throw new Error('No fue posible cargar los gastos de hoy. Inténtalo de nuevo.')
    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

const fechaGastos = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' })
export function jornadaGastos() { return fechaGastos.format(new Date()) }
function inicioDiaGastos(dia: string) {
  const referencia = Date.parse(`${dia}T12:00:00Z`)
  let desde = referencia - 36 * 3600_000
  let hasta = referencia + 36 * 3600_000
  while (desde < hasta) {
    const medio = Math.floor((desde + hasta) / 2)
    if (fechaGastos.format(medio) < dia) desde = medio + 1
    else hasta = medio
  }
  return new Date(desde).toISOString()
}
function limitesGastos(dia: string) {
  const siguiente = new Date(`${dia}T12:00:00Z`)
  siguiente.setUTCDate(siguiente.getUTCDate() + 1)
  return [inicioDiaGastos(dia), inicioDiaGastos(siguiente.toISOString().slice(0, 10))]
}

export async function obtenerPaginaGastos(perfil: Perfil, dia: string, pagina = 1): Promise<Pagina<GastoExtra>> {
  try {
    const [desde, hasta] = limitesGastos(dia)
    const { data, count, error } = await supabase.from('gastos_extras')
      .select('id, tipo, monto, motivo, creado_en, anulado, estado, motivo_revision, vendedor_id, sucursal_id, comprobante_url', { count: 'exact' })
      .eq('vendedor_id', perfil.id).eq('sucursal_id', perfil.sucursal_id ?? '')
      .gte('creado_en', desde).lt('creado_en', hasta)
      .order('creado_en', { ascending: false }).order('id', { ascending: false })
      .range(...rangoPagina(pagina)).returns<GastoExtra[]>()
    if (error) throw new Error('No fue posible cargar los gastos de hoy. Inténtalo de nuevo.')
    return { filas: data ?? [], total: count ?? 0 }
  } catch (error: unknown) { throw new Error(mensajeErrorSupabase(error), { cause: error }) }
}

// A complete day total needs all active amounts, never just the visible page.
// Read compact, bounded batches; no SQL change or PostgREST aggregate feature required.
export async function obtenerTotalGastosHoy(perfil: Perfil, dia: string): Promise<number> {
  try {
    const [desde, hasta] = limitesGastos(dia)
    let total = 0
    for (let offset = 0; ; offset += 500) {
      const { data, count, error } = await supabase.from('gastos_extras').select('monto', { count: 'exact' })
        .eq('vendedor_id', perfil.id).eq('sucursal_id', perfil.sucursal_id ?? '').eq('anulado', false).eq('estado', 'aprobado')
        .gte('creado_en', desde).lt('creado_en', hasta)
        .order('id', { ascending: true }).range(offset, offset + 499).returns<{ monto: number }[]>()
      if (error) throw new Error('No fue posible cargar el total de gastos. Inténtalo de nuevo.')
      total += (data ?? []).reduce((sum, row) => sum + Number(row.monto), 0)
      if ((data?.length ?? 0) < 500 || (count !== null && offset + 500 >= count)) return total
    }
  } catch (error: unknown) { throw new Error(mensajeErrorSupabase(error), { cause: error }) }
}

export interface CrearGastoPayload {
  id: string
  comprobante_url: string | null
  tipo: string
  monto: number
  motivo: string
  vendedor_id: string
  sucursal_id: string
  creado_por: string
}

export async function crearGasto(
  payload: CrearGastoPayload,
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase.from('gastos_extras').insert({
      id: payload.id,
      tipo: payload.tipo,
      monto: payload.monto,
      motivo: payload.motivo,
      vendedor_id: payload.vendedor_id,
      sucursal_id: payload.sucursal_id,
      creado_por: payload.creado_por,
      anulado: false,
      comprobante_url: payload.comprobante_url,
    })
    return { error: error ? mensajeErrorSupabase(error) : null }
  } catch (error: unknown) {
    return { error: mensajeErrorSupabase(error) }
  }
}

// --- HU-07: comprobante privado del gasto ---
const BUCKET_COMPROBANTES = 'comprobantes-gastos'

export const TOPE_COMPROBANTES_DIA = 30
const ERROR_SUBIDA_COMPROBANTE = 'No se pudo subir la foto del comprobante. Revisa tu conexión e inténtalo de nuevo.'

export async function subirComprobanteGasto(ruta: string, foto: File): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase.storage.from(BUCKET_COMPROBANTES).upload(ruta, foto, { contentType: 'image/jpeg', upsert: false })
    if (!error) return { error: null }
    if (await alcanzoTopeComprobantes(ruta)) {
      return { error: `Llegaste al máximo de ${TOPE_COMPROBANTES_DIA} fotos de comprobantes por hoy. Podrás registrar más gastos mañana; si es urgente, avisa a administración.` }
    }
    return { error: ERROR_SUBIDA_COMPROBANTE }
  } catch {
    return { error: ERROR_SUBIDA_COMPROBANTE }
  }
}

// The database enforces the daily cap (Chile day); this only chooses the message after a rejected upload.
async function alcanzoTopeComprobantes(ruta: string): Promise<boolean> {
  const carpeta = ruta.slice(0, ruta.lastIndexOf('/'))
  const { data, error } = await supabase.storage.from(BUCKET_COMPROBANTES)
    .list(carpeta, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } })
  if (error || !data) return false
  const hoy = jornadaGastos()
  return data.filter((objeto) => objeto.created_at && fechaGastos.format(new Date(objeto.created_at)) === hoy).length >= TOPE_COMPROBANTES_DIA
}

export async function obtenerUrlComprobante(ruta: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET_COMPROBANTES).createSignedUrl(ruta, 120)
  if (error || !data) throw new Error('No fue posible abrir la foto del comprobante. Inténtalo de nuevo.')
  return data.signedUrl
}

// --- HU-05: bidones vacíos recibidos en ventas menos devueltos en bodega, por jornada ---
export async function obtenerBidonesVaciosHoy(perfil: Perfil): Promise<BidonesVaciosDia[]> {
  try {
    if (perfil.rol !== 'vendedor') return []
    const { data, error } = await supabase.rpc('mis_bidones_vacios', { p_fecha: jornadaGastos() })
    if (error) throw error
    return (data ?? []).map((fila) => ({ ...fila, cantidad: Number(fila.cantidad) }))
  } catch (error: unknown) {
    throw new Error('No fue posible cargar los bidones vacíos de hoy. Inténtalo de nuevo.', { cause: error })
  }
}

// --- HU-01: RPC registrar_venta ---
export async function registrarVenta(
  args: RegistrarVentaArgs & { p_idempotency_key: string },
): Promise<{ id: string | null; error: string | null; sinConexion?: boolean }> {
  try {
    const rpcArgs = {
      p_cliente_id: args.p_cliente_id,
      p_metodo_pago: args.p_metodo_pago,
      // TODO(#51): DetalleVentaInput is an interface, so it lacks the Json index signature; change it to a type alias in ventas/types.ts to drop this cast.
      p_detalles: args.p_detalles as unknown as Json,
      p_descuento: args.p_descuento,
      p_observaciones: args.p_observaciones,
      p_idempotency_key: args.p_idempotency_key,
      p_tipo_documento: args.p_tipo_documento,
      p_folio_documento: args.p_folio_documento,
    }
    const { data, error } = await supabase.rpc('registrar_venta', rpcArgs)

    if (error) {
      return { id: null, error: mensajeErrorSupabase(error), sinConexion: esFalloDeRed(error.message) }
    }
    return { id: (data as string | null) ?? null, error: null }
  } catch (error: unknown) {
    return { id: null, error: mensajeErrorSupabase(error), sinConexion: esFalloDeRed(error instanceof Error ? error.message : undefined) }
  }
}

// --- HU-09: visualizar mi comisión ---
export interface ComisionVendedor {
  vendedor_id: string
  jornada: string
  tipo: 'agua' | 'hielo'
  base_comision: number
  porcentaje: number | null
  monto_fijo: number | null
  ventas_del_tipo: number
  comision: number
  unidades: number
}

export async function obtenerMiComision(
  vendedorId: string,
): Promise<ComisionVendedor[]> {
  try {
    const { data, error } = await supabase
      .from('v_comision_vendedor')
      .select('*')
      .eq('vendedor_id', vendedorId)
      .order('jornada', { ascending: false })
      .returns<ComisionVendedor[]>()

    if (error) {
      throw new Error('No fue posible obtener la comisión del vendedor')
    }

    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

export async function obtenerCantidadVentasJornada(
  vendedorId: string,
): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('contar_ventas_jornada', {
      p_vendedor_id: vendedorId,
    })

    if (error) {
      throw new Error('No fue posible obtener la cantidad de ventas')
    }

    return typeof data === 'number' ? data : 0
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}

// --- HU-08: ranking de vendedores ---
export interface RankingVendedor {
  vendedor_id: string
  sucursal_id: string | null
  vendedor: string
  mes: string
  cantidad_ventas: number
  total_vendido: number
}

export async function obtenerRankingVendedores(
  mes: string,
): Promise<RankingVendedor[]> {
  try {
    const inicioMes = `${mes}-01`
    const [anio, numeroMes] = mes.split('-').map(Number)

    const inicioMesSiguiente = new Date(
      Date.UTC(anio, numeroMes, 1),
    ).toISOString()

    const { data, error } = await supabase
      .from('v_ranking_vendedores')
      .select('*')
      .gte('mes', inicioMes)
      .lt('mes', inicioMesSiguiente)
      .order('total_vendido', { ascending: false })
      .returns<RankingVendedor[]>()

    if (error) {
      throw new Error('No fue posible obtener el ranking de vendedores')
    }

    return data ?? []
  } catch (error: unknown) {
    throw new Error(mensajeErrorSupabase(error), { cause: error })
  }
}
export async function obtenerResumenVenta(id: string): Promise<{ id: string; total: number }> {
  try {
    const { data, error } = await supabase.from('ventas').select('id, total').eq('id', id)
      .returns<{ id: string; total: number }[]>()
    if (error || !data?.[0]) throw error ?? new Error('Venta no disponible')
    return data[0]
  } catch (cause: unknown) {
    throw new Error('No fue posible cargar el resumen de la venta. Inténtalo de nuevo.', { cause })
  }
}

// --- HU-13: administración anula ventas y gastos del día con motivo; la base compensa carga y audita ---
export interface VentaDia {
  id: string
  creado_en: string
  total: number
  metodo_pago: string
  tipo_documento: string | null
  folio_documento: string | null
  anulado: boolean
  vendedor: { nombres: string; apellidos: string } | null
  cliente: { nombre: string } | null
  venta_detalles: { cantidad: number; subtotal: number; producto: { nombre: string } | null }[]
}

export interface GastoDia {
  id: string
  creado_en: string
  tipo: string
  monto: number
  motivo: string | null
  anulado: boolean
  estado: 'pendiente' | 'aprobado' | 'rechazado'
  motivo_revision: string | null
  vendedor: { nombres: string; apellidos: string } | null
}

// dia: YYYY-MM-DD in local time; empty means today.
function rangoDia(dia?: string) {
  const inicio = dia ? new Date(`${dia}T00:00:00`) : new Date()
  inicio.setHours(0, 0, 0, 0)
  const fin = new Date(inicio)
  fin.setDate(fin.getDate() + 1)
  return { desde: inicio.toISOString(), hasta: fin.toISOString() }
}

export async function obtenerVentasDia(sucursalId: string, dia?: string): Promise<VentaDia[]> {
  const { desde, hasta } = rangoDia(dia)
  const { data, error } = await supabase
    .from('ventas')
    .select('id, creado_en, total, metodo_pago, tipo_documento, folio_documento, anulado, vendedor:perfiles!ventas_vendedor_id_sucursal_id_fkey(nombres, apellidos), cliente:clientes!ventas_cliente_id_sucursal_id_fkey(nombre), venta_detalles(cantidad, subtotal, producto:productos(nombre))')
    .eq('sucursal_id', sucursalId)
    .gte('creado_en', desde)
    .lt('creado_en', hasta)
    .order('creado_en', { ascending: false })
    // shortcut: shows the first 300 sales of the day; paginate if a branch ever sells more.
    .limit(300)
    .returns<VentaDia[]>()
  if (error) throw new Error('No fue posible cargar las ventas del día. Inténtalo de nuevo.', { cause: error })
  return (data ?? []).map((venta) => ({ ...venta, total: Number(venta.total) }))
}

export async function obtenerGastosDia(sucursalId: string, dia?: string): Promise<GastoDia[]> {
  const { desde, hasta } = rangoDia(dia)
  const { data, error } = await supabase
    .from('gastos_extras')
    .select('id, creado_en, tipo, monto, motivo, anulado, estado, motivo_revision, vendedor:perfiles!gastos_extras_vendedor_id_sucursal_id_fkey(nombres, apellidos)')
    .eq('sucursal_id', sucursalId)
    .gte('creado_en', desde)
    .lt('creado_en', hasta)
    .order('creado_en', { ascending: false })
    .limit(300)
    .returns<GastoDia[]>()
  if (error) throw new Error('No fue posible cargar los gastos del día. Inténtalo de nuevo.', { cause: error })
  return (data ?? []).map((gasto) => ({ ...gasto, monto: Number(gasto.monto) }))
}

// The cancellation functions raise their own Spanish, user-facing messages for these codes.
function mensajeAnulacion(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  return code && ['22023', 'P0002', '42501'].includes(code) && message ? message : mensajeErrorSupabase(error)
}

export async function anularVenta(ventaId: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('anular_venta', { p_venta_id: ventaId, p_motivo: motivo.trim() })
  if (error) throw new Error(mensajeAnulacion(error), { cause: error })
}

export async function anularGasto(gastoId: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('anular_gasto', { p_gasto_id: gastoId, p_motivo: motivo.trim() })
  if (error) throw new Error(mensajeAnulacion(error), { cause: error })
}

// #140: only administration discounts a sale, after it is registered.
export async function aplicarDescuentoVenta(ventaId: string, descuento: number, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('aplicar_descuento_venta', { p_venta_id: ventaId, p_descuento: descuento, p_motivo: motivo.trim() })
  if (error) throw new Error(mensajeAnulacion(error), { cause: error })
}

// #144: expenses wait for approval; a rejection needs a reason.
export async function revisarGasto(gastoId: string, aprobar: boolean, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('revisar_gasto', { p_gasto_id: gastoId, p_aprobar: aprobar, p_motivo: motivo?.trim() || undefined })
  if (error) throw new Error(mensajeAnulacion(error), { cause: error })
}

// --- #141: ficha, comodatos, reasignación y carga inicial ---
export type ActualizarClientePayload = Omit<CrearClientePayload, 'vendedor_id' | 'sucursal_id' | 'creado_por'>

export async function actualizarCliente(clienteId: string, p: ActualizarClientePayload): Promise<void> {
  const { error } = await supabase.rpc('actualizar_cliente', {
    p_cliente_id: clienteId, p_nombre: p.nombre, p_direccion: p.direccion, p_telefono: p.telefono ?? '',
    p_numero_local: p.numero_local ?? '', p_tipo: p.tipo, p_rut: normalizarRut(p.rut), p_nombre_local: p.nombre_local,
    p_nombre_dueno: p.nombre_dueno, p_latitud: p.latitud as number, p_longitud: p.longitud as number,
    p_dias_visita: p.dias_visita, p_bidones_en_cliente: p.bidones_en_cliente,
  })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
}

export async function obtenerComodatos(clienteId: string): Promise<Comodato[]> {
  const { data, error } = await supabase.from('comodatos')
    .select('id, cliente_id, descripcion, cantidad, entregado_en, retirado_en, motivo_retiro')
    .eq('cliente_id', clienteId).order('entregado_en', { ascending: false }).order('id')
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
  return data ?? []
}

export async function registrarComodato(clienteId: string, descripcion: string, cantidad: number): Promise<void> {
  const { error } = await supabase.rpc('registrar_comodato', { p_cliente_id: clienteId, p_descripcion: descripcion, p_cantidad: cantidad })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
}

export async function retirarComodato(comodatoId: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('retirar_comodato', { p_comodato_id: comodatoId, p_motivo: motivo })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
}

// Ids de todos los clientes activos de un vendedor (para repartir su cartera completa).
export async function obtenerIdsClientesVendedor(vendedorId: string): Promise<string[]> {
  const { data, error } = await supabase.from('clientes').select('id').eq('vendedor_id', vendedorId).eq('activo', true).limit(1000)
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
  return (data ?? []).map((c) => c.id)
}

export async function reasignarClientes(clienteIds: string[], vendedores: string[]): Promise<number> {
  const { data, error } = await supabase.rpc('reasignar_clientes', { p_cliente_ids: clienteIds, p_vendedores: vendedores })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
  return data ?? 0
}

export interface FilaImportacion {
  nombre: string
  direccion: string
  telefono?: string
  rut?: string
  nombre_local?: string
  nombre_dueno?: string
  tipo?: string
  bidones?: string
}

export async function importarClientes(vendedorId: string, filas: FilaImportacion[]): Promise<number> {
  const { data, error } = await supabase.rpc('importar_clientes', { p_vendedor_id: vendedorId, p_filas: filas as unknown as Json })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
  return data ?? 0
}

// --- HU-16 (#64): ubicación del vendedor en ruta. Devuelve false si el servidor no la guardó
// (fuera del horario de jornada o menos de dos minutos desde el último punto).
export async function registrarUbicacion(latitud: number, longitud: number, precisionM: number | null): Promise<boolean> {
  const { data, error } = await supabase.rpc('registrar_ubicacion', {
    p_latitud: latitud, p_longitud: longitud, p_precision_m: precisionM === null ? (null as unknown as number) : Math.round(precisionM),
  })
  if (error) throw new Error(mensajeErrorSupabase(error), { cause: error })
  return data === true
}
