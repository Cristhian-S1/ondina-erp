import { useAuth } from '../../../context/auth-context'
import EstadoVista from '../../../components/EstadoVista'
import { useCargaVendedor } from '../hooks/useCargaVendedor'
import { useBidonesVacios } from '../hooks/useBidonesVacios'
import { btnSecondary, cardCls } from '../../../lib/ui'
import { RefreshIcon } from '../../../components/icons'
import { formatMiles } from '../../../lib/format'

export default function Carga() {
  const { perfil } = useAuth()
  const esAdmin = perfil?.rol === 'administrador'
  const { data, isLoading, refetch, isFetching, error } = useCargaVendedor()

  const cargaDisponible = (data ?? []).filter((c) => c.cantidad > 0)
  const bidones = useBidonesVacios()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Mi carga</h1>
          <p className="mt-1 text-sm text-slate-600">
            {esAdmin
              ? 'Productos asignados a tu usuario.'
              : 'Productos asignados a tu ruta para vender hoy.'}
          </p>
        </div>
        <button
          type="button"
          className={btnSecondary}
          onClick={() => { void refetch(); if (!esAdmin) void bidones.refetch() }}
          disabled={isFetching}
        >
          <RefreshIcon className="h-4 w-4" />
          Actualizar
        </button>
      </div>

      {isLoading ? (
        <EstadoVista variante="cargando" mensaje="Cargando carga..." />
      ) : error ? (
        <EstadoVista
          variante="error"
          mensaje="No fue posible cargar tu carga."
          onReintentar={() => void refetch()}
        />
      ) : !data || data.length === 0 ? (
        <EstadoVista
          variante="vacio"
          mensaje={
            esAdmin
              ? 'Tu usuario no tiene carga asignada. La carga de ruta se asigna a cada vendedor mediante despacho.'
              : 'Aún no se te ha asignado carga hoy.'
          }
        />
      ) : cargaDisponible.length === 0 ? (
        <EstadoVista variante="vacio" mensaje="Carga agotada. No quedan unidades disponibles." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {cargaDisponible.map((c) => (
            <article key={c.producto_id} data-testid="tarjeta-carga" className={`${cardCls} flex items-center justify-between gap-3 p-4`}>
              <div className="min-w-0">
                <h2 className="break-words text-base font-semibold text-slate-900">
                  {c.producto?.nombre ?? 'Producto'}
                </h2>
                <span className="mt-1 inline-block rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800">
                  {c.producto?.tipo === 'agua' ? 'Agua' : 'Hielo'}
                </span>
              </div>
              <p className="shrink-0 text-right text-xs text-slate-600">
                Disponibles
                <span className="block text-2xl font-semibold leading-tight text-slate-900">{formatMiles(c.cantidad)}</span>
              </p>
            </article>
          ))}
        </div>
      )}

      {!esAdmin && (
        <section className={cardCls} aria-labelledby="bidones-vacios-titulo">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 id="bidones-vacios-titulo" className="text-base font-semibold text-slate-900">Bidones vacíos por entregar hoy</h2>
            <p className="mt-1 text-xs text-slate-600">Vacíos recibidos en tus ventas de hoy menos los que bodega ya registró como devueltos.</p>
          </div>
          {bidones.isLoading ? (
            <EstadoVista variante="cargando" mensaje="Cargando bidones vacíos..." />
          ) : bidones.error ? (
            <EstadoVista variante="error" mensaje="No fue posible cargar los bidones vacíos de hoy." onReintentar={() => void bidones.refetch()} />
          ) : !bidones.data?.length ? (
            <EstadoVista variante="vacio" mensaje="Hoy no has recibido bidones vacíos." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {bidones.data.map((b) => (
                <li key={b.tipo_empaque_id} data-testid="bidones-vacios" className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="text-sm font-medium text-slate-900">{b.empaque_nombre}</span>
                  <span className={`text-lg font-semibold ${b.cantidad < 0 ? 'text-red-700' : 'text-slate-900'}`}>{formatMiles(b.cantidad)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <p className="text-xs text-slate-600">
        La carga la asigna bodega mediante despacho. Es solo lectura.
      </p>
    </div>
  )
}