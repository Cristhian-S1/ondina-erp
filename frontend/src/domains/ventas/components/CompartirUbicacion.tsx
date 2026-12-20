import { useEffect, useRef, useState } from 'react'
import { fmtFechaHora } from '../../../lib/format'
import { registrarUbicacion } from '../api'
import { MapPinIcon } from '../../../components/icons'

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

  const alternar = () => {
    ultimoEnvio.current = 0
    if (activo) setEstado({ tipo: 'apagado' })
    else if (!navigator.geolocation) setEstado({ tipo: 'error', mensaje: 'Este equipo no permite compartir la ubicación.' })
    else setEstado({ tipo: 'buscando' })
  }
  const detalle = estado.tipo === 'error' ? estado.mensaje
    : estado.tipo === 'activo' && estado.fueraHorario ? 'Fuera del horario de jornada: no se guarda.'
    : estado.tipo === 'activo' && estado.ultimo ? `Último punto guardado: ${fmtFechaHora(estado.ultimo)}`
    : activo ? 'Buscando ubicación...'
    : 'Solo con la app abierta y en horario de jornada. La ve solo la administración.'

  // Aparece en todas las pantallas del vendedor: una fila compacta con interruptor, para no competir con la tarea.
  return (
    <div role="region" aria-label="Ubicación en ruta" className={`mb-4 flex items-center gap-3 rounded-xl border px-3 py-2 ${activo ? 'border-brand-200 bg-brand-50' : 'border-linea bg-white'}`}>
      <MapPinIcon aria-hidden="true" className={`h-5 w-5 shrink-0 ${activo ? 'text-brand-700' : 'text-slate-500'}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{activo ? 'Compartiendo tu ubicación' : 'Ubicación en ruta desactivada'}</p>
        <p role="status" className={`text-xs ${estado.tipo === 'error' ? 'text-red-700' : 'text-slate-600'}`}>{detalle}</p>
      </div>
      <button type="button" role="switch" aria-checked={activo} aria-label="Compartir ubicación" onClick={alternar}
        className="group -mr-1 flex min-h-11 min-w-14 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
        <span className={`relative h-7 w-12 rounded-full transition-colors motion-reduce:transition-none ${activo ? 'bg-brand-600' : 'bg-slate-400 group-hover:bg-slate-500'}`}>
          <span className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${activo ? 'translate-x-5' : ''}`} />
        </span>
      </button>
    </div>
  )
}
