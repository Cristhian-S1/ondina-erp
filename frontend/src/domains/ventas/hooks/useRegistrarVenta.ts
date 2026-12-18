import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../context/auth-context'
import { registrarVenta } from '../api'
import { encolarVenta } from '../colaVentas'
import type { RegistrarVentaForm } from '../schemas'
import type { RegistrarVentaArgs } from '../types'

function aArgs(form: RegistrarVentaForm): RegistrarVentaArgs {
  return {
    p_cliente_id: form.clienteId,
    p_metodo_pago: form.metodoPago,
    p_detalles: form.detalles.map((d) => ({
      producto_id: d.productoId,
      cantidad: d.cantidad,
      precio_unitario: d.precioUnitario,
      envases_recibidos: d.envasesRecibidos,
    })),
    p_descuento: form.descuento,
    p_observaciones: form.observaciones ? form.observaciones : undefined,
    p_tipo_documento: form.tipoDocumento || undefined,
    p_folio_documento: form.tipoDocumento ? form.folioDocumento : undefined,
  }
}

export function useRegistrarVenta() {
  const { perfil } = useAuth()
  const queryClient = useQueryClient()
  const intento = useRef<{ contenido: string; clave: string } | null>(null)

  return useMutation({
    mutationFn: (form: RegistrarVentaForm) => {
      if (!perfil) throw new Error('No hay sesión activa')
      const args = aArgs(form)
      const contenido = JSON.stringify([perfil.id, args])
      if (intento.current?.contenido !== contenido) {
        intento.current = { contenido, clave: crypto.randomUUID() }
      }
      const clave = intento.current.clave
      return registrarVenta({ ...args, p_idempotency_key: clave }).then((res) => {
        if (!res.sinConexion) return { ...res, pendiente: false }
        // #145: sin señal se guarda en el teléfono y ColaVentasPendientes la envía al volver la conexión.
        encolarVenta(perfil.id, { clave, args, creadaEn: new Date().toISOString() })
        intento.current = null
        return { id: null, error: null, pendiente: true }
      })
    },
    onSuccess: (res, form) => {
      if (res.error || res.pendiente) return
      if (intento.current?.contenido === JSON.stringify([perfil?.id, aArgs(form)])) {
        intento.current = null
      }
      void queryClient.invalidateQueries({ queryKey: ['ventas', 'carga'] })
      void queryClient.invalidateQueries({ queryKey: ['ventas', 'bidones-vacios'] })
      void queryClient.invalidateQueries({ queryKey: ['ventas', 'historico'] })
      void queryClient.invalidateQueries({ queryKey: ['ventas', 'ranking'] })
      void queryClient.invalidateQueries({ queryKey: ['mi-comision'] })
    },
  })
}