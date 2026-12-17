import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  actualizarCliente, importarClientes, obtenerComodatos, obtenerIdsClientesVendedor, reasignarClientes,
  registrarComodato, retirarComodato, type ActualizarClientePayload, type FilaImportacion,
} from '../api'

// #141. Tras cada cambio se refresca la cartera completa: las claves de cartera empiezan por ['ventas', 'clientes'].
function useRefrescarCartera() {
  const queryClient = useQueryClient()
  return () => void queryClient.invalidateQueries({ queryKey: ['ventas', 'clientes'] })
}

export function useComodatos(clienteId: string | null) {
  return useQuery({
    queryKey: ['ventas', 'comodatos', clienteId],
    queryFn: () => obtenerComodatos(clienteId!),
    enabled: !!clienteId,
  })
}

export function useGestionComodatos(clienteId: string | null) {
  const queryClient = useQueryClient()
  const refrescar = () => void queryClient.invalidateQueries({ queryKey: ['ventas', 'comodatos', clienteId] })
  return {
    registrar: useMutation({
      mutationFn: ({ descripcion, cantidad }: { descripcion: string; cantidad: number }) => registrarComodato(clienteId!, descripcion, cantidad),
      onSuccess: refrescar,
    }),
    retirar: useMutation({
      mutationFn: ({ id, motivo }: { id: string; motivo: string }) => retirarComodato(id, motivo),
      onSuccess: refrescar,
    }),
  }
}

export function useActualizarCliente() {
  const refrescar = useRefrescarCartera()
  return useMutation({
    mutationFn: ({ id, datos }: { id: string; datos: ActualizarClientePayload }) => actualizarCliente(id, datos),
    onSuccess: refrescar,
  })
}

export function useReasignarClientes() {
  const refrescar = useRefrescarCartera()
  return useMutation({
    // Sin ids explícitos se reparte la cartera completa del vendedor de origen.
    mutationFn: async ({ clienteIds, origen, destinos }: { clienteIds?: string[]; origen?: string; destinos: string[] }) =>
      reasignarClientes(clienteIds ?? await obtenerIdsClientesVendedor(origen!), destinos),
    onSuccess: refrescar,
  })
}

export function useImportarClientes() {
  const refrescar = useRefrescarCartera()
  return useMutation({
    mutationFn: ({ vendedorId, filas }: { vendedorId: string; filas: FilaImportacion[] }) => importarClientes(vendedorId, filas),
    onSuccess: refrescar,
  })
}
