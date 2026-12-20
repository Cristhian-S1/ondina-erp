import { formatCantidad, formatMiles } from '../../../lib/format'

export interface PuntoIngreso { clave: string; etiqueta: string; total: number; ventas: number }

// Columnas de ingresos por periodo. Una sola serie en brand-600 (validada: contraste 5,1:1 sobre blanco),
// sin leyenda. La lista de abajo es la vista de tabla accesible, así que el gráfico se oculta a lectores
// de pantalla y el detalle de cada columna aparece al pasar el cursor.
export function GraficoPeriodo({ puntos }: { puntos: PuntoIngreso[] }) {
  const max = Math.max(...puntos.map((p) => p.total), 0)
  if (puntos.length < 2 || max <= 0) return null
  return (
    <div aria-hidden="true" data-testid="grafico-periodo" className="px-4 pt-4 pb-2">
      <p className="text-xs tabular-nums text-slate-600">${formatMiles(max)}</p>
      <div className="relative mt-1 flex h-36 items-end gap-0.5 border-b border-slate-300 sm:h-44">
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
        {puntos.map((p) => (
          <div key={p.clave} className="group relative flex h-full min-w-0 flex-1 items-end justify-center hover:bg-brand-50">
            <div className="w-full max-w-10 rounded-t bg-brand-600 group-hover:bg-brand-700" style={{ height: `${Math.max((p.total / max) * 100, p.total > 0 ? 2 : 0)}%` }} />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-brand-950 px-2.5 py-1.5 text-xs text-white shadow-card group-hover:block">
              <p className="font-semibold">{p.etiqueta}</p>
              <p className="tabular-nums">${formatMiles(p.total)}, {formatCantidad(p.ventas)} {p.ventas === 1 ? 'venta' : 'ventas'}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between gap-2 text-xs text-slate-600">
        <span>{puntos[0].etiqueta}</span>
        <span>{puntos[puntos.length - 1].etiqueta}</span>
      </div>
    </div>
  )
}

// Barra de proporción bajo un renglón (vendedor o producto): largo relativo al mayor total del grupo.
export function BarraProporcion({ total, max }: { total: number; max: number }) {
  if (max <= 0) return null
  return (
    <div aria-hidden="true" data-testid="barra-proporcion" className="mt-2 h-1.5 w-full basis-full rounded-full bg-brand-50">
      <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max((total / max) * 100, total > 0 ? 1 : 0)}%` }} />
    </div>
  )
}
