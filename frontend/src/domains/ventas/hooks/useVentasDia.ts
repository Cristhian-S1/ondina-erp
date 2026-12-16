import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { anularGasto, anularVenta, obtenerGastosDia, obtenerVentasDia } from '../api'

export function useVentasDia(sucursalId: string) {
  const queryClient = useQueryClient()
  const ventas = useQuery({ queryKey: ['ventas', 'dia', sucursalId, 'ventas'], queryFn: () => obtenerVentasDia(sucursalId), enabled: !!sucursalId, retry: false })
  const gastos = useQuery({ queryKey: ['ventas', 'dia', sucursalId, 'gastos'], queryFn: () => obtenerGastosDia(sucursalId), enabled: !!sucursalId, retry: false })
  // Cancelling changes loads, totals and commissions: refresh every sales query.
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: ['ventas'] })
  const anularV = useMutation({ mutationFn: ({ id, motivo }: { id: string; motivo: string }) => anularVenta(id, motivo), onSuccess })
  const anularG = useMutation({ mutationFn: ({ id, motivo }: { id: string; motivo: string }) => anularGasto(id, motivo), onSuccess })
  return { ventas, gastos, anularVenta: anularV, anularGasto: anularG }
}
