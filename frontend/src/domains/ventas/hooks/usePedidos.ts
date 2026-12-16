import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cerrarPedido, obtenerPedidos, registrarPedido } from '../api'

export function usePedidos(sucursalId: string, habilitado: boolean) {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: ['pedidos'] })
  const pedidos = useQuery({ queryKey: ['pedidos', sucursalId], queryFn: () => obtenerPedidos(sucursalId || undefined), enabled: habilitado })
  const registrar = useMutation({
    mutationFn: ({ clienteId, canal, detalle, vendedorId }: { clienteId: string; canal: string; detalle: string; vendedorId?: string }) =>
      registrarPedido(clienteId, canal, detalle, vendedorId),
    onSuccess,
  })
  const cerrar = useMutation({
    mutationFn: ({ id, entregado, motivo }: { id: string; entregado: boolean; motivo?: string }) => cerrarPedido(id, entregado, motivo),
    onSuccess,
  })
  return { pedidos, registrar, cerrar }
}
