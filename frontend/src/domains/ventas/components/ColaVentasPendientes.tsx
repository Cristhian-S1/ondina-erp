import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../context/auth-context'
import { fmtFechaHora } from '../../../lib/format'
import { registrarVenta } from '../api'
import { DIAS_VENCIMIENTO, leerCola, leerVencidas, llaveVencidas, marcarErrorVenta, olvidarVencidas, purgarVencidas, quitarVenta, suscribirCola } from '../colaVentas'

const REINTENTO_MS = 60_000

// #145: muestra las ventas guardadas sin señal y las envía al volver la conexión (al montar, con el
// evento `online` y cada minuto). Un rechazo del servidor (p. ej. sin stock) queda a la vista para
// que el vendedor la descarte y la registre de nuevo. Las de más de DIAS_VENCIMIENTO días se descartan
// con aviso (#172).
export default function ColaVentasPendientes() {
  const { perfil } = useAuth()
  const perfilId = perfil?.id ?? ''
  const queryClient = useQueryClient()
  const crudo = useSyncExternalStore(suscribirCola, () => (perfilId ? localStorage.getItem(`ondina:cola-ventas:${perfilId}`) : null))
  const cola = crudo && perfilId ? leerCola(perfilId) : []
  const [enviando, setEnviando] = useState(false)
  const vencidasCrudo = useSyncExternalStore(suscribirCola, () => (perfilId ? localStorage.getItem(llaveVencidas(perfilId)) : null))
  const vencidas = vencidasCrudo && perfilId ? leerVencidas(perfilId) : 0
  const ocupado = useRef(false)

  const enviar = useCallback(async () => {
    if (!perfilId) return
    purgarVencidas(perfilId)
    if (ocupado.current || !navigator.onLine) return
    ocupado.current = true
    setEnviando(true)
    let enviadas = 0
    try {
      for (const venta of leerCola(perfilId).filter((v) => !v.error)) {
        const res = await registrarVenta({ ...venta.args, p_idempotency_key: venta.clave })
        if (res.sinConexion) break
        if (res.id) { quitarVenta(perfilId, venta.clave); enviadas++ }
        else marcarErrorVenta(perfilId, venta.clave, res.error ?? 'El servidor rechazó la venta.')
      }
    } finally {
      ocupado.current = false
      setEnviando(false)
      if (enviadas) void queryClient.invalidateQueries({ queryKey: ['ventas'] })
    }
  }, [perfilId, queryClient])

  useEffect(() => {
    void enviar()
    const reloj = window.setInterval(() => void enviar(), REINTENTO_MS)
    window.addEventListener('online', enviar)
    return () => { window.clearInterval(reloj); window.removeEventListener('online', enviar) }
  }, [enviar])

  if (!cola.length && !vencidas) return null
  const pendientes = cola.filter((v) => !v.error).length
  return (
    <section role="region" aria-label="Ventas sin enviar" className="mb-4 space-y-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
      {vencidas > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="alert" className="text-red-800">Se descartaron {vencidas} venta(s) guardada(s) hace más de {DIAS_VENCIMIENTO} días sin poder enviarse. Regístralas de nuevo si corresponde.</p>
          <button type="button" className="min-h-11 rounded-lg border border-red-300 px-3 font-medium text-red-800" onClick={() => olvidarVencidas(perfilId)}>Entendido</button>
        </div>
      )}
      {pendientes > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="font-medium text-amber-900">
            {enviando ? 'Enviando ventas guardadas...' : `${pendientes} venta(s) guardada(s) en este teléfono; se enviarán al volver la señal.`}
          </p>
          <button type="button" className="min-h-11 rounded-lg border border-amber-400 px-3 font-medium text-amber-900" disabled={enviando} onClick={() => void enviar()}>Reintentar ahora</button>
        </div>
      )}
      {cola.filter((v) => v.error).map((v) => (
        <div key={v.clave} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 pt-2">
          <p role="alert" className="text-red-800">Venta del {fmtFechaHora(v.creadaEn)} rechazada: {v.error} Regístrala de nuevo si corresponde.</p>
          <button type="button" className="min-h-11 rounded-lg border border-red-300 px-3 font-medium text-red-800" onClick={() => quitarVenta(perfilId, v.clave)}>Descartar</button>
        </div>
      ))}
    </section>
  )
}
