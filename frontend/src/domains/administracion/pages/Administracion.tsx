import { useState } from 'react'
import { useAuth } from '../../../context/auth-context'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import { fmtFechaHora, formatMiles, formatMilesInput, parseMiles } from '../../../lib/format'
import { btnPrimary, btnSecondary, btnTertiary, cardCls, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import { ChevronDownIcon, PencilIcon } from '../../../components/icons'
import type { Producto, TipoProducto } from '../../../types'
import type { ProductoInput, ReglaComision } from '../api'
import { useCatalogo, useGuardarProducto, useReglasComision } from '../hooks/useAdministracion'

const TIPOS: { valor: TipoProducto; etiqueta: string }[] = [
  { valor: 'agua', etiqueta: 'Agua' },
  { valor: 'hielo', etiqueta: 'Hielo' },
]
const etiquetaTipo = (t: TipoProducto) => TIPOS.find((x) => x.valor === t)?.etiqueta ?? t

function describirRegla(r: Pick<ReglaComision, 'porcentaje' | 'monto_fijo'>) {
  const partes = []
  if (r.porcentaje != null) partes.push(`${r.porcentaje}% de la venta`)
  if (r.monto_fijo != null) partes.push(`${formatMiles(r.monto_fijo)} por unidad`)
  return partes.join(' + ') || 'Sin comisión'
}

function FormularioProducto({ producto, onClose }: { producto: Producto | 'nuevo'; onClose: () => void }) {
  const { empaques } = useCatalogo()
  const guardar = useGuardarProducto()
  const inicial = producto === 'nuevo' ? null : producto
  const [form, setForm] = useState({
    nombre: inicial?.nombre ?? '',
    tipo: inicial?.tipo ?? 'agua' as TipoProducto,
    empaque: inicial?.tipo_empaque_id ?? '',
    precio: inicial ? formatMilesInput(String(inicial.precio_base)) : '',
    mayor: inicial?.precio_mayor != null ? formatMilesInput(String(inicial.precio_mayor)) : '',
    departamento: inicial?.precio_departamento != null ? formatMilesInput(String(inicial.precio_departamento)) : '',
    activo: inicial?.activo ?? true,
  })
  const nombreValido = form.nombre.trim().length >= 2 && form.nombre.trim().length <= 80
  const valido = nombreValido && form.precio !== ''

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!valido) return
    const datos: ProductoInput = {
      id: inicial?.id, nombre: form.nombre, tipo: form.tipo, tipo_empaque_id: form.empaque || null,
      precio_base: parseMiles(form.precio), activo: form.activo,
      precio_mayor: form.mayor === '' ? null : parseMiles(form.mayor),
      precio_departamento: form.departamento === '' ? null : parseMiles(form.departamento),
    }
    guardar.mutate(datos, { onSuccess: onClose })
  }

  return (
    <form className="space-y-4" onSubmit={enviar}>
      <label className={labelCls}>Nombre
        <input className={inputCls} value={form.nombre} maxLength={80} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>Tipo
          <select className={inputCls} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value as TipoProducto })}>
            {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
          </select>
        </label>
        <label className={labelCls}>Empaque
          <select className={inputCls} value={form.empaque} onChange={(e) => setForm({ ...form, empaque: e.target.value })}>
            <option value="">Sin empaque</option>
            {empaques.data?.map((t) => <option key={t.id} value={t.id}>{t.nombre}{t.activo ? '' : ' (inactivo)'}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={labelCls}>Precio por unidad
          <input className={inputCls} inputMode="numeric" value={form.precio} onChange={(e) => setForm({ ...form, precio: formatMilesInput(e.target.value) })} />
        </label>
        <label className={labelCls}>Precio por mayor
          <input className={inputCls} inputMode="numeric" placeholder="Igual a unidad" value={form.mayor} onChange={(e) => setForm({ ...form, mayor: formatMilesInput(e.target.value) })} />
        </label>
        <label className={labelCls}>Precio departamento
          <input className={inputCls} inputMode="numeric" placeholder="Igual a unidad" value={form.departamento} onChange={(e) => setForm({ ...form, departamento: formatMilesInput(e.target.value) })} />
        </label>
      </div>
      <p className="text-xs text-slate-500">Al vender se usa el precio por mayor para clientes mayoristas y el de departamento para clientes de departamento; si está vacío, se usa el precio por unidad.</p>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
        Activo (disponible en ventas, despacho y producción)
      </label>
      {inicial && <p className="text-xs text-slate-500">Un producto con ventas o producción conserva su tipo y empaque, y no se elimina: se desactiva.</p>}
      {guardar.error && <p role="alert" className={errorBlockCls}>{guardar.error.message}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={btnSecondary} onClick={onClose}>Cancelar</button>
        <button type="submit" className={btnPrimary} disabled={!valido || guardar.isPending}>{guardar.isPending ? 'Guardando...' : 'Guardar producto'}</button>
      </div>
    </form>
  )
}

function Catalogo({ editable }: { editable: boolean }) {
  const { productos, empaques } = useCatalogo()
  const [editando, setEditando] = useState<Producto | 'nuevo' | null>(null)
  const nombreEmpaque = (id: string | null) => empaques.data?.find((t) => t.id === id)?.nombre ?? 'Sin empaque'

  return (
    <section className="space-y-3" aria-labelledby="titulo-catalogo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-catalogo" className="text-lg font-semibold text-slate-900">Catálogo de productos</h2>
        {editable && <button type="button" className={btnPrimary} onClick={() => setEditando('nuevo')}>Nuevo producto</button>}
      </div>
      {productos.isPending ? <EstadoVista variante="cargando" mensaje="Cargando productos..." />
        : productos.error ? <EstadoVista variante="error" mensaje={productos.error.message} onReintentar={() => void productos.refetch()} />
        : productos.data.length === 0 ? <EstadoVista variante="vacio" mensaje="Aún no hay productos." />
        : <ul className={`${cardCls} divide-y divide-linea`}>{productos.data.map((p) => (
          <li key={p.id} className={`flex items-center justify-between gap-3 px-4 py-3 ${p.activo ? "" : "opacity-60"}`}>
            <div>
              <p className="font-medium text-slate-900">{p.nombre}</p>
              <p className="text-sm text-slate-600">{etiquetaTipo(p.tipo)}, {nombreEmpaque(p.tipo_empaque_id)}, ${formatMiles(p.precio_base)}{p.precio_mayor != null ? `, mayor $${formatMiles(p.precio_mayor)}` : ''}{p.precio_departamento != null ? `, depto. $${formatMiles(p.precio_departamento)}` : ''}</p>
              {!p.activo && <p className="text-xs font-medium text-slate-500">Inactivo</p>}
            </div>
            {editable && <button type="button" className={`${btnTertiary} -my-2 -mr-2 shrink-0`} onClick={() => setEditando(p)} aria-label={`Editar ${p.nombre}`}><PencilIcon className="h-4 w-4" />Editar</button>}
          </li>))}</ul>}
      <Dialog open={!!editando} onClose={() => setEditando(null)} title={editando === 'nuevo' ? 'Nuevo producto' : 'Editar producto'}
        description="El cambio queda disponible de inmediato en ventas, despacho y producción.">
        {editando && <FormularioProducto key={editando === 'nuevo' ? 'nuevo' : editando.id} producto={editando} onClose={() => setEditando(null)} />}
      </Dialog>
    </section>
  )
}

function Comisiones({ editable }: { editable: boolean }) {
  const { reglas, nueva } = useReglasComision()
  const { productos } = useCatalogo()
  const [tipo, setTipo] = useState<TipoProducto>('agua')
  const [productoId, setProductoId] = useState('')
  const [porcentaje, setPorcentaje] = useState('')
  const [monto, setMonto] = useState('')
  const pct = porcentaje.trim() === '' ? null : Number(porcentaje.replace(',', '.'))
  const fijo = monto.trim() === '' ? null : parseMiles(monto)
  const valido = (pct != null || fijo != null) && (pct == null || (Number.isFinite(pct) && pct >= 0 && pct <= 100))
  const nombreProducto = (id: string | null) => productos.data?.find((p) => p.id === id)?.nombre
  // A product rule wins over its type rule, so both are shown as current.
  const vigentes = (reglas.data ?? []).filter((r) => !r.vigente_hasta).map((r) => ({
    id: r.id, regla: r,
    etiqueta: r.producto_id ? (nombreProducto(r.producto_id) ?? 'Producto') : `${etiquetaTipo(r.tipo_producto)} (todos)`,
  }))
  const productosDelTipo = (productos.data ?? []).filter((p) => p.tipo === tipo)

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!valido) return
    nueva.mutate({ tipo, porcentaje: pct, montoFijo: fijo, productoId: productoId || null }, { onSuccess: () => { setPorcentaje(''); setMonto('') } })
  }

  return (
    <section className="space-y-3" aria-labelledby="titulo-comisiones">
      <h2 id="titulo-comisiones" className="text-lg font-semibold text-slate-900">Comisiones</h2>
      <p className="text-sm text-slate-600">Una regla nueva rige desde el momento en que se guarda. Las ventas anteriores conservan la regla con la que se hicieron.</p>
      {reglas.isPending ? <EstadoVista variante="cargando" mensaje="Cargando reglas..." />
        : reglas.error ? <EstadoVista variante="error" mensaje={reglas.error.message} onReintentar={() => void reglas.refetch()} />
        : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {vigentes.length === 0 && <p className="text-sm text-slate-600">Sin reglas vigentes.</p>}
              {vigentes.map((v) => (
                <div key={v.id} className={`${cardCls} p-4`}>
                  <p className="text-sm text-slate-600">{v.etiqueta}, vigente</p>
                  <p className="mt-1 font-semibold text-slate-900">{describirRegla(v.regla)}</p>
                  <p className="text-xs text-slate-500">Desde {fmtFechaHora(v.regla.vigente_desde)}</p>
                </div>
              ))}
            </div>
            {editable && (
              <form className={`${cardCls} grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-5 sm:gap-4`} onSubmit={enviar}>
                <label className={`${labelCls} col-span-2 sm:col-span-1`}>Tipo
                  <select className={inputCls} value={tipo} onChange={(e) => { setTipo(e.target.value as TipoProducto); setProductoId('') }}>
                    {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
                  </select>
                </label>
                <label className={`${labelCls} col-span-2 sm:col-span-1`}>Producto
                  <select className={inputCls} value={productoId} onChange={(e) => setProductoId(e.target.value)}>
                    <option value="">Todos los de este tipo</option>
                    {productosDelTipo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </label>
                <label className={labelCls}>Porcentaje (%)
                  <input className={inputCls} inputMode="decimal" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
                </label>
                <label className={labelCls}>Monto fijo por unidad
                  <input className={inputCls} inputMode="numeric" value={monto} onChange={(e) => setMonto(formatMilesInput(e.target.value))} />
                </label>
                <button type="submit" className={`${btnPrimary} col-span-2 sm:col-span-1`} disabled={!valido || nueva.isPending}>{nueva.isPending ? 'Guardando...' : 'Aplicar nueva regla'}</button>
                {nueva.error && <p role="alert" className={`${errorBlockCls} col-span-2 sm:col-span-5`}>{nueva.error.message}</p>}
              </form>
            )}
            <details className={`${cardCls} group`}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 [&::-webkit-details-marker]:hidden">
                Historial de reglas
                <ChevronDownIcon className="h-5 w-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <ul className="divide-y divide-slate-100 border-t border-linea px-4 text-sm">{reglas.data.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="text-slate-900">{r.producto_id ? (nombreProducto(r.producto_id) ?? 'Producto') : etiquetaTipo(r.tipo_producto)}: {describirRegla(r)}</span>
                  <span className="text-slate-600">{fmtFechaHora(r.vigente_desde)} → {r.vigente_hasta ? fmtFechaHora(r.vigente_hasta) : 'vigente'}</span>
                </li>))}</ul>
            </details>
          </>
        )}
    </section>
  )
}

export default function Administracion() {
  const { perfil } = useAuth()
  const editable = !perfil?.sucursal_id
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Administración</h1>
        <p className="mt-1 text-sm text-slate-600">Catálogo de productos y reglas de comisión.</p>
      </div>
      {!editable && <p role="note" className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">Solo la administración general puede modificar el catálogo y las comisiones. Aquí puedes consultarlos.</p>}
      <Catalogo editable={editable} />
      <Comisiones editable={editable} />
    </div>
  )
}
