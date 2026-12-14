import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../context/auth-context'
import { crearGasto, subirComprobanteGasto, type CrearGastoPayload } from '../api'
import { rutaComprobante } from '../comprobante'
import type { CrearGastoInput } from '../schemas'

export function useCrearGasto() {
  const { perfil } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CrearGastoInput & { foto?: File | null }) => {
      if (!perfil) throw new Error('No hay sesión activa')
      if (!perfil.sucursal_id) throw new Error('Tu usuario no tiene sucursal asignada')
      // The id is generated here so the photo is uploaded before the row that references it (HU-07).
      const id = crypto.randomUUID()
      const ruta = input.foto ? rutaComprobante(perfil.sucursal_id, perfil.id, id) : null
      if (input.foto && ruta) {
        const subida = await subirComprobanteGasto(ruta, input.foto)
        // shortcut: a photo uploaded before a failed insert stays as an orphan object; add a cleanup job if it becomes common.
        if (subida.error) return { error: subida.error }
      }
      const payload: CrearGastoPayload = {
        id,
        comprobante_url: ruta,
        tipo: input.tipo,
        monto: input.monto,
        motivo: input.motivo,
        vendedor_id: perfil.id,
        sucursal_id: perfil.sucursal_id,
        creado_por: perfil.id,
      }
      return crearGasto(payload)
    },
    onSuccess: (res) => {
      if (res.error) return
      void queryClient.invalidateQueries({ queryKey: ['ventas', 'gastos'] })
    },
  })
}
