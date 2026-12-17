import { lazy, Suspense, useState } from 'react'
import EstadoVista from '../../../components/EstadoVista'
import InputFecha from '../../../components/InputFecha'
import SucursalSelector from '../../../components/SucursalSelector'
import { useJornadaSantiago } from '../../../lib/jornada'
import { cardCls, inputCls, labelCls, tdCls, thCls } from '../../../lib/ui'
import { useRutaVendedor, useVendedores } from '../hooks/useAdministracion'

const MapaRuta = lazy(() => import('../components/MapaRuta'))

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' })

// HU-16 (#64): ruta del día de un vendedor. Finalidad: coordinar entregas y pedidos, seguridad del
// vendedor y confirmar visitas. Los puntos se borran a los 30 días.
export default function Ubicaciones() {
  const hoy = useJornadaSantiago()
  const [sucursalId, setSucursalId] = useState('')
  const [vendedorId, setVendedorId] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const vendedores = useVendedores(sucursalId || undefined)
  const ruta = useRutaVendedor(vendedorId, fecha)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Geolocalización</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ruta del día de cada vendedor, según los puntos que comparte con la app abierta y en horario de jornada.
          Úsala para coordinar entregas y pedidos, la seguridad del vendedor y confirmar visitas. Se conserva 30 días.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <SucursalSelector value={sucursalId} onChange={(id) => { setSucursalId(id); setVendedorId('') }} />
        <label className={labelCls}>Vendedor
          <select className={inputCls} value={vendedorId} disabled={!sucursalId || vendedores.isLoading} onChange={(e) => setVendedorId(e.target.value)}>
            <option value="">Selecciona un vendedor...</option>
            {vendedores.data?.map((v) => <option key={v.id} value={v.id}>{v.nombres} {v.apellidos}</option>)}
          </select>
        </label>
        <label className={labelCls}>Día
          <InputFecha className={inputCls} value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value || hoy)} etiquetaCalendario="Elegir día" />
        </label>
      </div>

      {!vendedorId ? <EstadoVista variante="vacio" mensaje="Elige sucursal y vendedor para ver su ruta." />
        : ruta.isPending ? <EstadoVista variante="cargando" mensaje="Cargando ruta..." />
        : ruta.error ? <EstadoVista variante="error" mensaje={ruta.error.message} onReintentar={() => void ruta.refetch()} />
        : ruta.data.length === 0 ? <EstadoVista variante="vacio" mensaje="Sin puntos ese día: el vendedor no compartió su ubicación o fue fuera de jornada." />
        : (
          <>
            <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando mapa..." />}>
              <MapaRuta puntos={ruta.data} />
            </Suspense>
            <section className={cardCls}>
              <table className="w-full">
                <caption className="sr-only">Puntos de la ruta</caption>
                <thead><tr className="border-b border-slate-100 bg-slate-50"><th className={thCls}>Hora</th><th className={thCls}>Precisión</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {ruta.data.map((p) => (
                    <tr key={p.id}><td className={tdCls}>{hora(p.registrado_en)}</td><td className={tdCls}>{p.precision_m == null ? '—' : `± ${p.precision_m} m`}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
    </div>
  )
}
