import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../../context/auth-context'
import EstadoVista from '../../../components/EstadoVista'
import SucursalSelector from '../../../components/SucursalSelector'
import { obtenerProductos } from '../../../lib/catalog'
import { fmtFecha, formatCantidad, formatMiles } from '../../../lib/format'
import { inicioPeriodo, useJornadaSantiago } from '../../../lib/jornada'
import { btnTertiary, cardCls, inputCls, labelCls } from '../../../lib/ui'
import { DownloadIcon, PrinterIcon } from '../../../components/icons'
import type { Agrupacion, TotalesReporte } from '../api'
import { useReporte, useVendedores } from '../hooks/useAdministracion'
import { descargarCsv, reporteACsv } from '../exportar'
import { BarraProporcion, GraficoPeriodo } from '../components/GraficoIngresos'
import { serieContinua } from '../serie'

const AGRUPACIONES: { valor: Agrupacion; etiqueta: string }[] = [
  { valor: 'dia', etiqueta: 'Diario' },
  { valor: 'semana', etiqueta: 'Semanal' },
  { valor: 'mes', etiqueta: 'Mensual' },
]

function etiquetaPeriodo(periodo: string, agrupacion: Agrupacion) {
  if (agrupacion === 'mes') {
    return new Date(`${periodo}T12:00:00Z`).toLocaleDateString('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  }
  return agrupacion === 'semana' ? `Semana del ${fmtFecha(periodo)}` : fmtFecha(periodo)
}

function Fila({ titulo, detalle, fila, extra, max }: { titulo: string; detalle?: string; fila: TotalesReporte; extra?: string; max?: number }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <div>
        <p className="font-medium text-slate-900">{titulo}</p>
        <p className="text-xs text-slate-600">{formatCantidad(fila.ventas)} {fila.ventas === 1 ? 'venta' : 'ventas'}, {formatCantidad(fila.unidades)} {fila.unidades === 1 ? 'unidad' : 'unidades'}{detalle ? `, ${detalle}` : ''}</p>
      </div>
      <div className="text-right">
        <p className="font-semibold text-slate-900">${formatMiles(fila.total)}</p>
        {extra && <p className="text-xs text-slate-600">{extra}</p>}
      </div>
      {max !== undefined && <BarraProporcion total={fila.total} max={max} />}
    </li>
  )
}

function Seccion({ titulo, vacio, grafico, children }: { titulo: string; vacio: boolean; grafico?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={cardCls} aria-label={titulo}>
      <h2 className="border-b border-linea px-4 py-3 text-base font-semibold text-slate-900">{titulo}</h2>
      {vacio ? <p className="px-4 py-3 text-sm text-slate-600">Sin ventas en el rango elegido.</p> : <>{grafico}<ul className="divide-y divide-slate-100">{children}</ul></>}
    </section>
  )
}

export default function Reportes() {
  const { perfil } = useAuth()
  const hoy = useJornadaSantiago()
  const esGlobal = !perfil?.sucursal_id
  const [desde, setDesde] = useState(() => inicioPeriodo(hoy, 6))
  const [hasta, setHasta] = useState(hoy)
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('dia')
  const [sucursalElegida, setSucursal] = useState('')
  const [vendedorId, setVendedorId] = useState('')
  const [productoId, setProductoId] = useState('')
  const sucursalId = perfil?.sucursal_id ?? sucursalElegida
  const vendedores = useVendedores(sucursalId || undefined)
  const productos = useQuery({ queryKey: ['catalogo', 'productos'], queryFn: () => obtenerProductos(true) })
  const rangoValido = !!desde && !!hasta && desde <= hasta
  const reporte = useReporte({ desde, hasta, agrupacion, sucursalId, vendedorId, productoId }, hasta >= hoy)
  const r = reporte.data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Reportes de ventas</h1>
        <p className="mt-1 text-sm text-slate-600">Montos netos de descuentos, sin ventas anuladas. El rango que incluye hoy se actualiza cada minuto.</p>
        <p className="mt-1 hidden text-sm text-slate-600 print:block">Del {fmtFecha(desde)} al {fmtFecha(hasta)}</p>
        {r && rangoValido && (
          <div className="-ml-3 mt-2 flex flex-wrap gap-1 print:hidden">
            <button type="button" className={btnTertiary}
              onClick={() => descargarCsv(`reporte-ventas-${desde}-a-${hasta}.csv`, reporteACsv(r, (p) => etiquetaPeriodo(p, agrupacion)))}>
              <DownloadIcon className="h-4 w-4" />Descargar Excel (CSV)
            </button>
            <button type="button" className={btnTertiary} onClick={() => window.print()}><PrinterIcon className="h-4 w-4" />Imprimir o guardar PDF</button>
          </div>
        )}
      </div>

      <div className={`${cardCls} grid grid-cols-2 gap-3 p-4 sm:gap-4 lg:grid-cols-5 print:hidden`}>
        <label className={labelCls}>Desde
          <input type="date" className={inputCls} value={desde} max={hoy} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label className={labelCls}>Hasta
          <input type="date" className={inputCls} value={hasta} max={hoy} onChange={(e) => setHasta(e.target.value)} />
        </label>
        <label className={`${labelCls} col-span-2 sm:col-span-1`}>Agrupar
          <select className={inputCls} value={agrupacion} onChange={(e) => setAgrupacion(e.target.value as Agrupacion)}>
            {AGRUPACIONES.map((a) => <option key={a.valor} value={a.valor}>{a.etiqueta}</option>)}
          </select>
        </label>
        {esGlobal && <SucursalSelector value={sucursalElegida} onChange={(id) => { setSucursal(id); setVendedorId('') }} />}
        <label className={`${labelCls} col-span-2 sm:col-span-1`}>Vendedor
          <select className={inputCls} value={vendedorId} onChange={(e) => setVendedorId(e.target.value)}>
            <option value="">Todos</option>
            {vendedores.data?.map((v) => <option key={v.id} value={v.id}>{v.nombres} {v.apellidos}</option>)}
          </select>
        </label>
        <label className={`${labelCls} col-span-2 sm:col-span-1`}>Producto
          <select className={inputCls} value={productoId} onChange={(e) => setProductoId(e.target.value)}>
            <option value="">Todos</option>
            {productos.data?.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
      </div>

      {!rangoValido ? <EstadoVista variante="vacio" mensaje="La fecha inicial debe ser anterior o igual a la final." />
        : reporte.isPending ? <EstadoVista variante="cargando" mensaje="Calculando reporte..." />
        : reporte.error ? <EstadoVista variante="error" mensaje={reporte.error.message} onReintentar={() => void reporte.refetch()} />
        : r && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {[['Ingresos', `$${formatMiles(r.total)}`], ['Ventas', formatCantidad(r.ventas)], ['Unidades', formatCantidad(r.unidades)]].map(([t, v], i) => (
                <div key={t} className={`${cardCls} p-4 ${i === 0 ? 'col-span-2 sm:col-span-1' : ''}`}>
                  <p className="text-sm text-slate-600">{t}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{v}</p>
                </div>
              ))}
            </div>
            <Seccion titulo="Ingresos por periodo" vacio={r.por_periodo.length === 0}
              grafico={<GraficoPeriodo puntos={serieContinua(r.por_periodo, agrupacion).map((f) => ({ clave: f.periodo, etiqueta: etiquetaPeriodo(f.periodo, agrupacion), total: f.total, ventas: f.ventas }))} />}>
              {r.por_periodo.map((f) => <Fila key={f.periodo} titulo={etiquetaPeriodo(f.periodo, agrupacion)} fila={f} />)}
            </Seccion>
            <div className="grid gap-6 lg:grid-cols-2">
              <Seccion titulo="Por vendedor" vacio={r.por_vendedor.length === 0}>
                {r.por_vendedor.map((f) => <Fila key={f.vendedor_id} titulo={f.vendedor ?? 'Vendedor'} fila={f} max={Math.max(...r.por_vendedor.map((v) => v.total))}
                  extra={`Comisión del rango: $${formatMiles(f.comision)}`} />)}
              </Seccion>
              <Seccion titulo="Por producto" vacio={r.por_producto.length === 0}>
                {r.por_producto.map((f) => <Fila key={f.producto_id} titulo={f.producto} fila={f} max={Math.max(...r.por_producto.map((v) => v.total))} />)}
              </Seccion>
            </div>
            {productoId && <p className="text-xs text-slate-500">La comisión por vendedor considera todos sus productos del rango, no solo el filtrado.</p>}
          </>
        )}
    </div>
  )
}
