import { useState } from 'react'
import EstadoVista from '../../../components/EstadoVista'
import Paginacion from '../../../components/Paginacion'
import { fmtFechaHora } from '../../../lib/format'
import { cardCls, inputCls, labelCls } from '../../../lib/ui'
import type { RegistroAuditoria } from '../api'
import { useAuditoria } from '../hooks/useAdministracion'

// Tablas con trigger de auditoría en la base; la clave es el nombre real de la tabla.
const TABLAS: Record<string, string> = {
  ventas: 'Ventas', venta_detalles: 'Detalle de ventas', pedidos: 'Pedidos', clientes: 'Clientes',
  comodatos: 'Comodatos', visitas_sin_compra: 'Visitas sin compra', gastos_extras: 'Gastos',
  carga_vendedor: 'Carga del vendedor', despachos: 'Despachos', despacho_detalles: 'Detalle de despachos',
  despacho_envases: 'Envases despachados', devoluciones_productos: 'Devoluciones de productos',
  devoluciones_envases: 'Devoluciones de envases', mermas: 'Mermas', stock_bodega: 'Stock de bodega',
  stock_envases: 'Stock de envases', producciones: 'Producción', incidencias_produccion: 'Incidencias de producción',
  productos: 'Productos', reglas_comision: 'Reglas de comisión', perfiles: 'Usuarios', configuracion: 'Configuración',
}
const ACCIONES: Record<string, string> = { INSERT: 'Creación', UPDATE: 'Modificación', DELETE: 'Eliminación' }
// Columnas técnicas que cambian solas y no aportan al leer el historial.
const OMITIR = new Set(['actualizado_en', 'creado_en', 'id'])

const texto = (v: unknown) => v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)

function camposCambiados(r: Pick<RegistroAuditoria, 'valores_anteriores' | 'valores_nuevos'>) {
  const antes = r.valores_anteriores ?? {}
  const despues = r.valores_nuevos ?? {}
  return [...new Set([...Object.keys(antes), ...Object.keys(despues)])]
    .filter((k) => !OMITIR.has(k) && JSON.stringify(antes[k]) !== JSON.stringify(despues[k]))
    .map((campo) => ({ campo: campo.replace(/_/g, ' '), antes: texto(antes[campo]), despues: texto(despues[campo]) }))
}

function Registro({ r }: { r: RegistroAuditoria }) {
  const cambios = r.accion === 'UPDATE' ? camposCambiados(r) : []
  return (
    <li className={`${cardCls} px-4 py-3`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-semibold text-slate-900">{ACCIONES[r.accion] ?? r.accion} en {TABLAS[r.tabla] ?? r.tabla}</p>
        <p className="text-sm text-slate-600">{fmtFechaHora(r.creado_en)}</p>
      </div>
      <p className="text-sm text-slate-700">{r.usuario ? `${r.usuario.nombres} ${r.usuario.apellidos}` : 'Sistema'}</p>
      {r.motivo && <p className="mt-1 text-sm text-slate-700">Motivo: {r.motivo}</p>}
      {cambios.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium text-brand-700">{cambios.length === 1 ? '1 campo cambiado' : `${cambios.length} campos cambiados`}</summary>
          <dl className="mt-2 space-y-1">
            {cambios.map((c) => (
              <div key={c.campo} className="break-words">
                <dt className="inline font-medium text-slate-900">{c.campo}: </dt>
                <dd className="inline text-slate-700">{c.antes} → {c.despues}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </li>
  )
}

export default function Auditoria() {
  const [tabla, setTabla] = useState('')
  const [pagina, setPagina] = useState(1)
  const consulta = useAuditoria(pagina, tabla)
  const datos = consulta.data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Auditoría</h1>
        <p className="mt-1 text-sm text-slate-600">Historial de cambios y anulaciones: qué cambió, quién y cuándo.</p>
      </div>
      <div className="max-w-xs">
        <label htmlFor="auditoria-tabla" className={labelCls}>Área</label>
        <select id="auditoria-tabla" className={inputCls} value={tabla} onChange={(e) => { setTabla(e.target.value); setPagina(1) }}>
          <option value="">Todas</option>
          {Object.entries(TABLAS).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
        </select>
      </div>
      {consulta.isPending ? <EstadoVista variante="cargando" mensaje="Cargando historial..." />
        : consulta.isError ? <EstadoVista variante="error" mensaje="No fue posible cargar el historial. Inténtalo de nuevo." onReintentar={() => void consulta.refetch()} />
        : datos && datos.total === 0 ? <EstadoVista variante="vacio" mensaje="No hay cambios registrados." />
        : datos && <>
          <ul className="space-y-3">{datos.filas.map((r) => <Registro key={r.id} r={r} />)}</ul>
          <Paginacion pagina={pagina} total={datos.total} onCambiar={setPagina} cargando={consulta.isPlaceholderData} etiqueta="Páginas del historial" />
        </>}
    </div>
  )
}
