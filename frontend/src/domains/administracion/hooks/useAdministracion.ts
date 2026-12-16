import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { obtenerProductos, obtenerTiposEmpaque } from '../../../lib/catalog'
import {
  HISTORIAL_PAGINA, configurarDiasInactividad, guardarProducto, nuevaReglaComision, obtenerHistorialCliente, obtenerReglasComision,
  obtenerReporte, obtenerSeguimientoClientes, obtenerVendedores,
  type FiltrosReporte, type ProductoInput,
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
    mutationFn: ({ tipo, porcentaje, montoFijo }: { tipo: TipoProducto; porcentaje: number | null; montoFijo: number | null }) =>
      nuevaReglaComision(tipo, porcentaje, montoFijo),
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
