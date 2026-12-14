import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../../context/auth-context'
import { jornadaGastos, obtenerBidonesVaciosHoy } from '../api'

export function useBidonesVacios() {
  const { perfil } = useAuth()
  return useQuery({
    queryKey: ['ventas', 'bidones-vacios', perfil?.id, jornadaGastos()],
    queryFn: () => (perfil ? obtenerBidonesVaciosHoy(perfil) : Promise.resolve([])),
    enabled: perfil?.rol === 'vendedor',
  })
}
