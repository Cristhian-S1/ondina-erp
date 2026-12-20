import { fmtFecha, formatMiles } from '../../../lib/format'
import { thCls } from '../../../lib/ui'
import type { FilaCuadre } from '../types'
import { etiquetaVendedorHistorial } from '../vendedores'
import type { RecursosDespacho } from './despachos.types'

// Los valores de comparación solo se muestran cuando la base los entrega (comparacion_disponible); jamás se
// derivan en el navegador. `carga_actual` es la carga de hoy, no una foto de un día pasado.
function Comparacion({ fila }: { fila: FilaCuadre }) {
  if (!fila.comparacion_disponible) {
    return <span className="text-slate-600">Comparación no disponible</span>
  }
  const dato = (etiqueta: string, valor: number | null) => (
    <span className="block">{etiqueta}: <b>{valor === null ? '—' : formatMiles(valor)}</b></span>
  )
  return <>
    {dato('Saldo inicial', fila.saldo_inicial)}
    {dato('Carga actual (hoy)', fila.carga_actual)}
    {dato('Diferencia', fila.diferencia_carga)}
  </>
}

// Nueve columnas no caben como tabla bajo 1024 px: hasta lg cada fila es un bloque compacto de 4 columnas,
// con producto y saldo arriba, fecha y vendedor en una línea y los cuatro movimientos en una fila.
// Mismo árbol DOM que la tabla, como en tablaResponsiva.
const tablaCls = 'block w-full lg:table'
const theadCls = 'sr-only lg:not-sr-only lg:table-header-group'
const tbodyCls = 'block divide-y divide-linea lg:table-row-group lg:divide-slate-100'
const filaCls = 'grid grid-cols-4 gap-x-3 gap-y-2 px-5 py-4 lg:table-row lg:p-0'
const celdaCls = 'block min-w-0 text-sm text-slate-900 lg:table-cell lg:px-4 lg:py-3'
const anchaCls = `${celdaCls} col-span-4`
const productoCls = `${celdaCls} order-first col-span-3 lg:order-none`
const numeroCls = `${celdaCls} tabular-nums lg:text-right`
const etiquetaMovilCls = 'block text-xs font-medium text-slate-600 lg:hidden'

export default function TablaCuadre({ filas, recursos }: { filas: FilaCuadre[]; recursos: RecursosDespacho }) {
  const vendedor = (id: string) => {
    const v = recursos.vendedoresHistorial.find(x => x.id === id)
    return v ? etiquetaVendedorHistorial(v) : `Vendedor no disponible, ref. ${id.slice(0, 8)}`
  }
  const producto = (id: string) => recursos.productos.find(p => p.id === id)?.nombre ?? 'Producto no disponible'
  return (
    <div className="lg:overflow-x-auto">
      <table role="table" className={tablaCls} aria-label="Cuadre diario por vendedor y producto">
        <thead role="rowgroup" className={theadCls}>
          <tr role="row" className="border-b border-linea bg-fondo">
            <th role="columnheader" scope="col" className={thCls}>Fecha</th>
            <th role="columnheader" scope="col" className={thCls}>Vendedor</th>
            <th role="columnheader" scope="col" className={thCls}>Producto</th>
            <th role="columnheader" scope="col" className={`${thCls} text-right`}>Despachado</th>
            <th role="columnheader" scope="col" className={`${thCls} text-right`}>Vendido</th>
            <th role="columnheader" scope="col" className={`${thCls} text-right`}>Devuelto</th>
            <th role="columnheader" scope="col" className={`${thCls} text-right`}>Mermas</th>
            <th role="columnheader" scope="col" className={`${thCls} text-right`}>Saldo de movimientos del día</th>
            <th role="columnheader" scope="col" className={thCls}>Comparación de carga</th>
          </tr>
        </thead>
        <tbody role="rowgroup" className={tbodyCls}>
          {filas.map(f => (
            <tr role="row" key={`${f.fecha}:${f.vendedor_id}:${f.producto_id}`} className={filaCls}>
              <td role="cell" className={`${celdaCls} text-xs text-slate-600 lg:text-sm lg:text-slate-900`}><span className="sr-only lg:hidden">Fecha </span>{fmtFecha(f.fecha)}</td>
              <td role="cell" className={`${celdaCls} col-span-3 truncate text-xs text-slate-600 lg:whitespace-normal lg:text-sm lg:text-slate-900`}><span className="sr-only lg:hidden">Vendedor </span>{vendedor(f.vendedor_id)}</td>
              <td role="cell" className={productoCls}><span className="sr-only lg:hidden">Producto </span><span className="text-base font-semibold lg:text-sm lg:font-normal">{producto(f.producto_id)}</span></td>
              <td role="cell" className={numeroCls}><span className={etiquetaMovilCls}>Despachado</span>{formatMiles(f.despachado)}</td>
              <td role="cell" className={numeroCls}><span className={etiquetaMovilCls}>Vendido</span>{formatMiles(f.vendido)}</td>
              <td role="cell" className={numeroCls}><span className={etiquetaMovilCls}>Devuelto</span>{formatMiles(f.devuelto)}</td>
              <td role="cell" className={numeroCls}><span className={etiquetaMovilCls}>Mermas</span>{formatMiles(f.mermas)}</td>
              <td role="cell" className={`${celdaCls} order-first text-right tabular-nums`}><span className={etiquetaMovilCls}>Saldo del día</span><span className="text-base font-semibold lg:text-sm">{formatMiles(f.esperado_en_carga)}</span></td>
              <td role="cell" className={`${anchaCls} text-xs lg:text-sm`}><span className="sr-only lg:hidden">Comparación de carga: </span><Comparacion fila={f} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
