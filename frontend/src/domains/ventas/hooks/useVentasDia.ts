import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { anularGasto, anularVenta, aplicarDescuentoVenta, obtenerGastosDia, obtenerVentasDia, revisarGasto } from '../api'

export function useVentasDia(sucursalId: string, dia = '') {
  const queryClient = useQueryClient()
  const ventas = useQuery({ queryKey: ['ventas', 'dia', sucursalId, dia, 'ventas'], queryFn: () => obtenerVentasDia(sucursalId, dia || undefined), enabled: !!sucursalId, retry: false })
  const gastos = useQuery({ queryKey: ['ventas', 'dia', sucursalId, dia, 'gastos'], queryFn: () => obtenerGastosDia(sucursalId, dia || undefined), enabled: !!sucursalId, retry: false })
  // Cancelling changes loads, totals and commissions: refresh every sales query.
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: ['ventas'] })
  const anularV = useMutation({ mutationFn: ({ id, motivo }: { id: string; motivo: string }) => anularVenta(id, motivo), onSuccess })
  const anularG = useMutation({ mutationFn: ({ id, motivo }: { id: string; motivo: string }) => anularGasto(id, motivo), onSuccess })
  const descuento = useMutation({ mutationFn: ({ id, monto, motivo }: { id: string; monto: number; motivo: string }) => aplicarDescuentoVenta(id, monto, motivo), onSuccess })
  const revisar = useMutation({ mutationFn: ({ id, aprobar, motivo }: { id: string; aprobar: boolean; motivo?: string }) => revisarGasto(id, aprobar, motivo), onSuccess })
  return { ventas, gastos, anularVenta: anularV, anularGasto: anularG, descuento, revisar }
}
