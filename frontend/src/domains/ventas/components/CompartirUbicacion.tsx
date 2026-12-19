import { useEffect, useRef, useState } from 'react'
import { fmtFechaHora } from '../../../lib/format'
import { registrarUbicacion } from '../api'

const INTERVALO_MS = 5 * 60 * 1000

type Estado =
  | { tipo: 'apagado' }
  | { tipo: 'buscando' }
  | { tipo: 'activo'; ultimo: Date | null; fueraHorario: boolean }
  | { tipo: 'error'; mensaje: string }

// HU-16 (#64): el vendedor decide cuándo compartir. Solo funciona con la app abierta en primer
// plano (límite del navegador); se envía como máximo un punto cada 5 minutos.
export default function CompartirUbicacion() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'apagado' })
  const ultimoEnvio = useRef(0)
  const activo = estado.tipo !== 'apagado' && estado.tipo !== 'error'

  useEffect(() => {
    if (!activo || !navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const ahora = Date.now()
        if (ahora - ultimoEnvio.current < INTERVALO_MS) return
        ultimoEnvio.current = ahora
        registrarUbicacion(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy ?? null)
          .then((guardado) => setEstado((e) => e.tipo === 'apagado' ? e : {
            tipo: 'activo', ultimo: guardado ? new Date(ahora) : e.tipo === 'activo' ? e.ultimo : null, fueraHorario: !guardado,
          }))
          .catch(() => { ultimoEnvio.current = 0 })
      },
      (err) => setEstado({
        tipo: 'error',
        mensaje: err.code === 1
          ? 'Permiso de ubicación denegado. Puedes seguir usando la app; actívalo en el navegador si quieres compartirla.'
          : 'No se pudo obtener la ubicación. Revisa el GPS e inténtalo de nuevo.',
      }),
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 30_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [activo])

  return (
    <div role="region" aria-label="Ubicación en ruta" className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm">
      {/* Aparece en todas las pantallas del vendedor: una fila y un botón secundario para no competir con la tarea de la página. */}
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 font-medium text-slate-900">
          {activo ? 'Compartiendo tu ubicación en ruta' : 'Ubicación en ruta desactivada'}
        </p>
        <button type="button" aria-pressed={activo}
          className={`min-h-11 shrink-0 rounded-lg border px-3 font-medium ${activo ? 'border-brand-600 font-semibold text-brand-800 hover:bg-brand-50' : 'border-brand-600 text-brand-700 hover:bg-brand-50'}`}
          onClick={() => {
            ultimoEnvio.current = 0
            if (activo) setEstado({ tipo: 'apagado' })
            else if (!navigator.geolocation) setEstado({ tipo: 'error', mensaje: 'Este equipo no permite compartir la ubicación.' })
            else setEstado({ tipo: 'buscando' })
          }}>
          {activo ? 'Dejar de compartir' : 'Compartir ubicación'}
        </button>
      </div>
      <p role="status" className="pb-1 text-xs text-slate-600">
        {estado.tipo === 'error' ? estado.mensaje
          : estado.tipo === 'activo' && estado.fueraHorario ? 'Fuera del horario de jornada: no se guarda.'
          : estado.tipo === 'activo' && estado.ultimo ? `Último punto guardado: ${fmtFechaHora(estado.ultimo)}`
          : activo ? 'Buscando ubicación...'
          : 'Solo se comparte con la app abierta, en horario de jornada, y la ve la administración de tu sucursal.'}
      </p>
    </div>
  )
}
