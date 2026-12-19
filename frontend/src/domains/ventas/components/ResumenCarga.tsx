import { Link } from 'react-router-dom'
import EstadoVista from '../../../components/EstadoVista'
import { cardCls } from '../../../lib/ui'
import { formatMiles } from '../../../lib/format'
import { useCargaVendedor } from '../hooks/useCargaVendedor'

// HU-03: lo que le queda al vendedor para vender hoy. Vive en el inicio del vendedor.
export default function ResumenCarga() {
  const carga = useCargaVendedor()
  const disponible = (carga.data ?? []).filter((c) => c.cantidad > 0)

  return (
    <section aria-labelledby="mi-carga-hoy" className={cardCls}>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2">
        <h2 id="mi-carga-hoy" className="text-base font-semibold text-slate-900">Mi carga de hoy</h2>
        <Link to="/carga" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 hover:text-brand-800">
          Ver todo
        </Link>
      </div>
      {carga.isLoading ? (
        <EstadoVista variante="cargando" mensaje="Cargando carga..." />
      ) : carga.error ? (
        <EstadoVista variante="error" mensaje="No fue posible cargar tu carga." onReintentar={() => void carga.refetch()} />
      ) : disponible.length > 0 ? (
        <ul className="divide-y divide-slate-100">
          {disponible.slice(0, 5).map((c) => (
            <li key={c.producto_id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="truncate text-sm text-slate-900">{c.producto?.nombre ?? 'Producto'}</span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatMiles(c.cantidad)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EstadoVista variante="vacio" mensaje={carga.data?.length ? 'Carga agotada. No quedan unidades disponibles.' : 'Aún no se te ha asignado carga hoy.'} />
      )}
    </section>
  )
}
