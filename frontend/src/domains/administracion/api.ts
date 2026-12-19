import { supabase } from '../../lib/supabase'
import { mensajeErrorSupabase } from '../../lib/errors'
import type { Role, TipoProducto } from '../../types'
import { fechaSantiago } from '../../lib/jornada'
import { rangoPagina, type Pagina } from '../../lib/paginacion'

// The admin RPCs raise Spanish messages with these codes; anything else gets the generic mapping.
function mensajeAdmin(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  return code && ['22023', 'P0001', 'P0002', '42501'].includes(code) && message ? message : mensajeErrorSupabase(error)
}

function fallar(error: unknown): never {
  throw new Error(mensajeAdmin(error), { cause: error })
}

// --- HU-14: reportes ---
export type Agrupacion = 'dia' | 'semana' | 'mes'

export interface FiltrosReporte {
  desde: string
  hasta: string
  agrupacion: Agrupacion
  sucursalId?: string
  vendedorId?: string
  productoId?: string
}

export interface TotalesReporte { total: number; ventas: number; unidades: number }

export interface ReporteVentas extends TotalesReporte {
  por_periodo: (TotalesReporte & { periodo: string })[]
  por_vendedor: (TotalesReporte & { vendedor_id: string; vendedor: string | null; comision: number })[]
  por_producto: (TotalesReporte & { producto_id: string; producto: string })[]
}

export async function obtenerReporte(f: FiltrosReporte): Promise<ReporteVentas> {
  const { data, error } = await supabase.rpc('reporte_ventas', {
    p_desde: f.desde,
    p_hasta: f.hasta,
    p_agrupacion: f.agrupacion,
    p_sucursal_id: f.sucursalId || undefined,
    p_vendedor_id: f.vendedorId || undefined,
    p_producto_id: f.productoId || undefined,
  })
  if (error) fallar(error)
  return data as unknown as ReporteVentas
}

export interface VendedorFiltro { id: string; nombres: string; apellidos: string }

// RLS limits a branch administrator to their own sellers.
export async function obtenerVendedores(sucursalId?: string): Promise<VendedorFiltro[]> {
  let query = supabase.from('perfiles').select('id, nombres, apellidos').eq('rol', 'vendedor')
  if (sucursalId) query = query.eq('sucursal_id', sucursalId)
  const { data, error } = await query.order('nombres').returns<VendedorFiltro[]>()
  if (error) fallar(error)
  return data ?? []
}

// --- HU-11 / HU-12: seguimiento e historial de clientes ---
export interface SeguimientoCliente {
  cliente_id: string
  nombre: string
  sucursal_id: string
  vendedor_id: string
  vendedor: string | null
  compras: number
  total_comprado: number
  ultima_compra: string | null
  dias_sin_comprar: number
  dias_configurados: number
  inactivo: boolean
  visitas_sin_compra: number
  ultima_visita: string | null
}

export async function obtenerSeguimientoClientes(sucursalId?: string): Promise<SeguimientoCliente[]> {
  const { data, error } = await supabase.rpc('clientes_seguimiento', { p_sucursal_id: sucursalId || undefined })
  if (error) fallar(error)
  return (data ?? []) as SeguimientoCliente[]
}

export interface VentaHistorial {
  id: string
  creado_en: string
  total: number
  descuento: number
  metodo_pago: string
  anulado: boolean
  vendedor: { nombres: string; apellidos: string } | null
  venta_detalles: { cantidad: number; subtotal: number; producto: { nombre: string } | null }[]
}

export const HISTORIAL_PAGINA = 50

export async function obtenerHistorialCliente(clienteId: string, pagina: number): Promise<VentaHistorial[]> {
  const { data, error } = await supabase
    .from('ventas')
    .select('id, creado_en, total, descuento, metodo_pago, anulado, vendedor:perfiles!ventas_vendedor_id_sucursal_id_fkey(nombres, apellidos), venta_detalles(cantidad, subtotal, producto:productos(nombre))')
    .eq('cliente_id', clienteId)
    .order('creado_en', { ascending: false })
    .order('id')
    .range(pagina * HISTORIAL_PAGINA, (pagina + 1) * HISTORIAL_PAGINA - 1)
    .returns<VentaHistorial[]>()
  if (error) fallar(error)
  return data ?? []
}

export async function configurarDiasInactividad(dias: number): Promise<void> {
  const { error } = await supabase.rpc('configurar_dias_inactividad', { p_dias: dias })
  if (error) fallar(error)
}

// --- HU-17: catálogo ---
export interface ProductoInput {
  id?: string
  nombre: string
  tipo: TipoProducto
  tipo_empaque_id: string | null
  precio_base: number
  precio_mayor: number | null
  precio_departamento: number | null
  activo: boolean
}

export async function guardarProducto(p: ProductoInput): Promise<string> {
  const { data, error } = await supabase.rpc('guardar_producto', {
    p_id: p.id ?? undefined,
    p_nombre: p.nombre.trim(),
    p_tipo: p.tipo,
    p_tipo_empaque_id: p.tipo_empaque_id ?? undefined,
    p_precio_base: p.precio_base,
    p_activo: p.activo,
    p_precio_mayor: p.precio_mayor ?? undefined,
    p_precio_departamento: p.precio_departamento ?? undefined,
  })
  if (error) fallar(error)
  return data as string
}

// --- HU-15: comisiones ---
export interface ReglaComision {
  id: string
  tipo_producto: TipoProducto
  producto_id: string | null
  porcentaje: number | null
  monto_fijo: number | null
  vigente_desde: string
  vigente_hasta: string | null
}

export async function obtenerReglasComision(): Promise<ReglaComision[]> {
  const { data, error } = await supabase
    .from('reglas_comision')
    .select('id, tipo_producto, producto_id, porcentaje, monto_fijo, vigente_desde, vigente_hasta')
    .order('vigente_desde', { ascending: false })
    .limit(50)
    .returns<ReglaComision[]>()
  if (error) fallar(error)
  return data ?? []
}

export async function nuevaReglaComision(
  tipo: TipoProducto, porcentaje: number | null, montoFijo: number | null, productoId: string | null = null,
): Promise<void> {
  const { error } = await supabase.rpc('nueva_regla_comision', {
    p_tipo: tipo,
    p_porcentaje: porcentaje ?? undefined,
    p_monto_fijo: montoFijo ?? undefined,
    p_producto_id: productoId ?? undefined,
  })
  if (error) fallar(error)
}

// --- HU-10 / #126: usuarios ---
export interface Usuario {
  id: string
  email: string
  nombres: string
  apellidos: string
  rut: string | null
  telefono: string | null
  rol: Role
  sucursal_id: string | null
  activo: boolean
  creado_en: string
}

export interface UsuarioInput {
  nombres: string
  apellidos: string
  rut: string
  telefono: string
  rol: Role
  sucursal_id: string | null
}

export async function listarUsuarios(sucursalId?: string): Promise<Usuario[]> {
  const { data, error } = await supabase.rpc('listar_usuarios', { p_sucursal_id: sucursalId })
  if (error) fallar(error)
  return (data ?? []) as Usuario[]
}

export async function actualizarUsuario(id: string, u: UsuarioInput): Promise<void> {
  const { error } = await supabase.rpc('actualizar_usuario', {
    p_id: id, p_nombres: u.nombres, p_apellidos: u.apellidos, p_rut: u.rut, p_telefono: u.telefono,
    p_rol: u.rol, p_sucursal_id: u.sucursal_id,
  })
  if (error) fallar(error)
}

// Auth changes go through the admin-usuarios Edge Function; the service key never reaches the browser.
async function invocarUsuarios(body: Record<string, unknown>): Promise<{ id?: string; aviso?: string }> {
  const { data, error } = await supabase.functions.invoke('admin-usuarios', { body })
  if (error) {
    const respuesta = (error as { context?: unknown }).context
    const detalle = respuesta instanceof Response ? await respuesta.json().catch(() => null) as { error?: string } | null : null
    throw new Error(detalle?.error ?? 'No se pudo completar la acción. Revisa tu conexión e intenta de nuevo.', { cause: error })
  }
  return data ?? {}
}

export async function crearUsuario(u: UsuarioInput & { email: string; password: string }): Promise<string | undefined> {
  return (await invocarUsuarios({ accion: 'crear', ...u })).id
}

export async function restablecerPassword(id: string, password: string): Promise<void> {
  await invocarUsuarios({ accion: 'password', id, password })
}

export async function cambiarEstadoUsuario(id: string, activo: boolean): Promise<string | undefined> {
  return (await invocarUsuarios({ accion: 'estado', id, activo })).aviso
}

// --- HU-16 (#64): ruta del día de un vendedor (RLS limita a administración de su ámbito) ---
export interface PuntoRuta {
  id: number
  latitud: number
  longitud: number
  precision_m: number | null
  registrado_en: string
}

export async function obtenerRutaVendedor(vendedorId: string, fecha: string): Promise<PuntoRuta[]> {
  // Rango amplio en UTC; el día exacto en hora de Chile se filtra en el cliente (cambia con el horario de verano).
  const desde = new Date(`${fecha}T00:00:00Z`); desde.setUTCHours(-12)
  const hasta = new Date(`${fecha}T00:00:00Z`); hasta.setUTCHours(36)
  const { data, error } = await supabase.from('ubicaciones_vendedores')
    .select('id, latitud, longitud, precision_m, registrado_en')
    .eq('vendedor_id', vendedorId).gte('registrado_en', desde.toISOString()).lt('registrado_en', hasta.toISOString())
    .order('registrado_en').limit(1000)
  if (error) fallar(error)
  return (data ?? []).filter((p) => fechaSantiago(new Date(p.registrado_en)) === fecha)
}

export interface RegistroAuditoria {
  id: number
  tabla: string
  accion: string
  creado_en: string
  motivo: string | null
  valores_anteriores: Record<string, unknown> | null
  valores_nuevos: Record<string, unknown> | null
  usuario: { nombres: string; apellidos: string } | null
}

export async function obtenerPaginaAuditoria(opciones: { pagina: number; tabla?: string }): Promise<Pagina<RegistroAuditoria>> {
  let query = supabase.from('auditoria')
    .select('id, tabla, accion, creado_en, motivo, valores_anteriores, valores_nuevos, usuario:perfiles!auditoria_usuario_id_fkey(nombres, apellidos)', { count: 'exact' })
    .order('creado_en', { ascending: false }).order('id', { ascending: false })
  if (opciones.tabla) query = query.eq('tabla', opciones.tabla)
  const { data, count, error } = await query.range(...rangoPagina(opciones.pagina)).returns<RegistroAuditoria[]>()
  if (error) fallar(error)
  return { filas: data ?? [], total: count ?? 0 }
}
