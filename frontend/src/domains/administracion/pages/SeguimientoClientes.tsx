import { useState } from 'react'
import { useAuth } from '../../../context/auth-context'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import SucursalSelector from '../../../components/SucursalSelector'
import { fmtFecha, fmtFechaHora, formatMiles } from '../../../lib/format'
import { btnPrimary, btnSecondary, cardCls, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import type { SeguimientoCliente } from '../api'
import { useHistorialCliente, useSeguimientoClientes } from '../hooks/useAdministracion'

function Historial({ cliente, onClose }: { cliente: SeguimientoCliente | null; onClose: () => void }) {
  const historial = useHistorialCliente(cliente?.cliente_id ?? null)
  const ventas = historial.data?.pages.flat() ?? []
  return (
    <Dialog open={!!cliente} onClose={onClose} title={`Historial de ${cliente?.nombre ?? ''}`}
      description="Solo lectura. Para corregir una venta del día usa Ventas del día.">
      {historial.isPending ? <EstadoVista variante="cargando" mensaje="Cargando historial..." />
        : historial.error ? <EstadoVista variante="error" mensaje={historial.error.message} onReintentar={() => void historial.refetch()} />
        : ventas.length === 0 ? <EstadoVista variante="vacio" mensaje="Este cliente aún no tiene compras." />
        : <ul className="max-h-[60vh] space-y-3 overflow-y-auto">{ventas.map((v) => (
          <li key={v.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm font-medium text-slate-900">{fmtFechaHora(v.creado_en)} · {v.vendedor ? `${v.vendedor.nombres} ${v.vendedor.apellidos}` : 'Vendedor'}</p>
              <p className={`text-sm font-semibold ${v.anulado ? 'text-slate-400 line-through' : 'text-slate-900'}`}>${formatMiles(v.total)}</p>
            </div>
            <p className="mt-1 text-sm text-slate-700">{v.venta_detalles.map((d) => `${d.cantidad} × ${d.producto?.nombre ?? 'Producto'} ($${formatMiles(d.subtotal)})`).join(', ')}</p>
            <p className="mt-1 text-xs text-slate-500">{v.metodo_pago}{v.descuento > 0 ? ` · descuento $${formatMiles(v.descuento)}` : ''}{v.anulado ? ' · Anulada' : ''}</p>
          </li>))}
          {historial.hasNextPage && (
            <li><button type="button" className={`${btnSecondary} w-full`} disabled={historial.isFetchingNextPage}
              onClick={() => void historial.fetchNextPage()}>{historial.isFetchingNextPage ? 'Cargando...' : 'Cargar más'}</button></li>
          )}</ul>}
    </Dialog>
  )
}

export default function SeguimientoClientes() {
  const { perfil } = useAuth()
  const esGlobal = !perfil?.sucursal_id
  const [sucursalId, setSucursalId] = useState('')
  const { clientes, configurar } = useSeguimientoClientes(esGlobal ? sucursalId || undefined : undefined)
  const [soloInactivos, setSoloInactivos] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [seleccionado, setSeleccionado] = useState<SeguimientoCliente | null>(null)
  const [dias, setDias] = useState('')

  const lista = clientes.data ?? []
  const inactivos = lista.filter((c) => c.inactivo)
  const diasConfigurados = lista[0]?.dias_configurados
  const texto = busqueda.trim().toLowerCase()
  const visibles = (soloInactivos ? inactivos : lista).filter((c) => c.nombre.toLowerCase().includes(texto))
  const diasNumero = Number(dias)
  const diasValido = Number.isInteger(diasNumero) && diasNumero >= 1 && diasNumero <= 365

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Clientes y alertas</h1>
        <p className="mt-1 text-sm text-slate-600">Compras por cliente e inactivos para contactar. Toca un cliente para ver su historial.</p>
      </div>
      {esGlobal && <SucursalSelector value={sucursalId} onChange={setSucursalId} />}
      {esGlobal && !sucursalId && <p className="text-sm text-slate-600">Sin sucursal elegida se muestran todas.</p>}

      {clientes.isPending ? <EstadoVista variante="cargando" mensaje="Cargando clientes..." />
        : clientes.error ? <EstadoVista variante="error" mensaje={clientes.error.message} onReintentar={() => void clientes.refetch()} />
        : (
          <>
            <div role="status" className={`rounded-2xl px-4 py-3 text-sm ${inactivos.length ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
              {inactivos.length
                ? <><strong>{inactivos.length} {inactivos.length === 1 ? 'cliente inactivo' : 'clientes inactivos'}</strong>: llevan {diasConfigurados} días o más sin comprar.</>
                : 'No hay clientes inactivos.'}
            </div>

            {esGlobal && perfil?.rol === 'administrador' && (
              <form className={`${cardCls} flex flex-wrap items-end gap-3 p-4`}
                onSubmit={(e) => { e.preventDefault(); if (diasValido) configurar.mutate(diasNumero, { onSuccess: () => setDias('') }) }}>
                <label className={`${labelCls} w-56`}>Días sin compra para alertar
                  <input type="number" min={1} max={365} inputMode="numeric" className={inputCls} value={dias}
                    placeholder={diasConfigurados ? String(diasConfigurados) : '7'} onChange={(e) => setDias(e.target.value)} />
                </label>
                <button type="submit" className={btnPrimary} disabled={!diasValido || configurar.isPending}>
                  {configurar.isPending ? 'Guardando...' : 'Guardar periodo'}
                </button>
                {configurar.error && <p role="alert" className={`${errorBlockCls} w-full`}>{configurar.error.message}</p>}
              </form>
            )}

            <div className="flex flex-wrap items-end gap-3">
              <label className={`${labelCls} min-w-[12rem] flex-1`}>Buscar cliente
                <input className={inputCls} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </label>
              <div className="flex gap-2" role="group" aria-label="Filtro de clientes">
                <button type="button" className={soloInactivos ? btnPrimary : btnSecondary} aria-pressed={soloInactivos} onClick={() => setSoloInactivos(true)}>Inactivos ({inactivos.length})</button>
                <button type="button" className={!soloInactivos ? btnPrimary : btnSecondary} aria-pressed={!soloInactivos} onClick={() => setSoloInactivos(false)}>Todos ({lista.length})</button>
              </div>
            </div>

            {visibles.length === 0 ? <EstadoVista variante="vacio" mensaje="No hay clientes para mostrar." />
              : <ul className="space-y-3">{visibles.map((c) => (
                <li key={c.cliente_id}>
                  <button type="button" className={`${cardCls} w-full p-4 text-left hover:border-slate-300`} onClick={() => setSeleccionado(c)}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900">{c.nombre}</p>
                        <p className="text-sm text-slate-600">{c.vendedor ?? 'Sin vendedor'} · {c.compras} compras · ${formatMiles(c.total_comprado)}</p>
                      </div>
                      <div className="text-right text-sm">
                        {c.inactivo && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Inactivo</span>}
                        <p className="mt-1 text-slate-600">{c.ultima_compra ? `Última compra ${fmtFecha(c.ultima_compra)} (${c.dias_sin_comprar} días)` : 'Nunca ha comprado'}</p>
                        {c.ultima_visita && <p className="text-xs text-slate-500">{c.visitas_sin_compra} {c.visitas_sin_compra === 1 ? 'visita' : 'visitas'} sin compra · última {fmtFecha(c.ultima_visita)}</p>}
                      </div>
                    </div>
                  </button>
                </li>))}</ul>}
          </>
        )}
      <Historial cliente={seleccionado} onClose={() => setSeleccionado(null)} />
    </div>
  )
}
