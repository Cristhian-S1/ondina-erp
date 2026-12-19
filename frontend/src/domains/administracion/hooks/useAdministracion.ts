import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { obtenerProductos, obtenerTiposEmpaque } from '../../../lib/catalog'
import {
  HISTORIAL_PAGINA, actualizarUsuario, cambiarEstadoUsuario, crearUsuario, listarUsuarios, restablecerPassword,
  configurarDiasInactividad, guardarProducto, nuevaReglaComision, obtenerHistorialCliente, obtenerReglasComision,
  obtenerPaginaAuditoria, obtenerReporte, obtenerRutaVendedor, obtenerSeguimientoClientes, obtenerVendedores,
  type FiltrosReporte, type ProductoInput, type UsuarioInput,
} from '../api'
import type { TipoProducto } from '../../../types'

export function useReporte(filtros: FiltrosReporte, enVivo: boolean) {
  return useQuery({
    queryKey: ['reportes', filtros],
    queryFn: () => obtenerReporte(filtros),
    // RNF-03: today's report follows sales as sellers register them.
    refetchInterval: enVivo ? 60_000 : false,
    retry: false,
  })
}

export function useVendedores(sucursalId?: string) {
  return useQuery({ queryKey: ['reportes', 'vendedores', sucursalId ?? 'todas'], queryFn: () => obtenerVendedores(sucursalId) })
}

export function useCatalogo() {
  const productos = useQuery({ queryKey: ['catalogo', 'productos'], queryFn: () => obtenerProductos(true) })
  const empaques = useQuery({ queryKey: ['catalogo', 'empaques'], queryFn: () => obtenerTiposEmpaque(true) })
  return { productos, empaques }
}

export function useGuardarProducto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (p: ProductoInput) => guardarProducto(p),
    // Sales, bodega and production forms read products under their own keys.
    onSuccess: () => queryClient.invalidateQueries(),
  })
}

export function useReglasComision() {
  const queryClient = useQueryClient()
  const reglas = useQuery({ queryKey: ['comisiones', 'reglas'], queryFn: obtenerReglasComision })
  const nueva = useMutation({
    mutationFn: ({ tipo, porcentaje, montoFijo, productoId = null }: {
      tipo: TipoProducto; porcentaje: number | null; montoFijo: number | null; productoId?: string | null
    }) => nuevaReglaComision(tipo, porcentaje, montoFijo, productoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comisiones'] }),
  })
  return { reglas, nueva }
}

export function useSeguimientoClientes(sucursalId?: string) {
  const queryClient = useQueryClient()
  const clientes = useQuery({ queryKey: ['seguimiento-clientes', sucursalId ?? 'todas'], queryFn: () => obtenerSeguimientoClientes(sucursalId) })
  const configurar = useMutation({
    mutationFn: (dias: number) => configurarDiasInactividad(dias),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['seguimiento-clientes'] }),
  })
  return { clientes, configurar }
}

export function useHistorialCliente(clienteId: string | null) {
  return useInfiniteQuery({
    queryKey: ['seguimiento-clientes', 'historial', clienteId],
    queryFn: ({ pageParam }) => obtenerHistorialCliente(clienteId as string, pageParam),
    initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => (ultima.length === HISTORIAL_PAGINA ? paginas.length : undefined),
    enabled: !!clienteId,
  })
}

export function useUsuarios(sucursalId?: string) {
  const queryClient = useQueryClient()
  const lista = useQuery({ queryKey: ['usuarios', sucursalId ?? 'todas'], queryFn: () => listarUsuarios(sucursalId) })
  // Seller lists elsewhere (reports, dispatch) depend on profiles too.
  const refrescar = () => queryClient.invalidateQueries()
  const crear = useMutation({ mutationFn: (u: Parameters<typeof crearUsuario>[0]) => crearUsuario(u), onSuccess: refrescar })
  const actualizar = useMutation({ mutationFn: ({ id, datos }: { id: string; datos: UsuarioInput }) => actualizarUsuario(id, datos), onSuccess: refrescar })
  const estado = useMutation({ mutationFn: ({ id, activo }: { id: string; activo: boolean }) => cambiarEstadoUsuario(id, activo), onSuccess: refrescar })
  const password = useMutation({ mutationFn: ({ id, clave }: { id: string; clave: string }) => restablecerPassword(id, clave) })
  return { lista, crear, actualizar, estado, password }
}

export function useRutaVendedor(vendedorId: string, fecha: string) {
  return useQuery({
    queryKey: ['administracion', 'ruta', vendedorId, fecha],
    queryFn: () => obtenerRutaVendedor(vendedorId, fecha),
    enabled: !!vendedorId && !!fecha,
  })
}

export function useAuditoria(pagina: number, tabla: string) {
  return useQuery({
    queryKey: ['auditoria', tabla, pagina],
    queryFn: () => obtenerPaginaAuditoria({ pagina, tabla: tabla || undefined }),
    placeholderData: keepPreviousData,
  })
}
