import { useState } from 'react'
import { useAuth } from '../../../context/auth-context'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import SucursalSelector from '../../../components/SucursalSelector'
import { fmtFechaHora } from '../../../lib/format'
import { btnDangerOutline, btnPrimary, btnQuitarLinea, btnSecondary, cardCls, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import type { Pedido } from '../api'
import { useClientesRuta } from '../hooks/useClientesRuta'
import { usePedidos } from '../hooks/usePedidos'
import { useVendedoresSucursal } from '../hooks/useVendedoresSucursal'

const CANALES = [
  { valor: 'telefono', etiqueta: 'Teléfono' },
  { valor: 'whatsapp', etiqueta: 'WhatsApp' },
  { valor: 'presencial', etiqueta: 'En persona' },
] as const
const ESTADOS = {
  pendiente: { texto: 'Pendiente', cls: 'bg-amber-50 text-amber-800' },
  entregado: { texto: 'Entregado', cls: 'bg-emerald-50 text-emerald-700' },
  cancelado: { texto: 'Cancelado', cls: 'bg-slate-100 text-slate-600' },
} as const
const etiquetaCanal = (c: string) => CANALES.find((x) => x.valor === c)?.etiqueta ?? c

// #143: orders customers place by phone or WhatsApp, assigned to a seller.
export default function Pedidos() {
  const { perfil } = useAuth()
  const esAdmin = perfil?.rol === 'administrador'
  const [sucursalElegida, setSucursal] = useState('')
  const sucursalId = perfil?.sucursal_id ?? sucursalElegida
  const { pedidos, registrar, cerrar } = usePedidos(esAdmin ? sucursalId : '', !esAdmin || !!sucursalId)
  const [vendedorId, setVendedorId] = useState('')
  const vendedores = useVendedoresSucursal(sucursalId)
  const clientes = useClientesRuta(sucursalId, vendedorId)
  const [form, setForm] = useState({ clienteId: '', canal: 'telefono', detalle: '' })
  const [cancelando, setCancelando] = useState<Pedido | null>(null)
  const [motivo, setMotivo] = useState('')
  const detalleValido = form.detalle.trim().length >= 3 && form.detalle.trim().length <= 500
  const pendientes = pedidos.data?.filter((p) => p.estado === 'pendiente') ?? []
  const cerrados = pedidos.data?.filter((p) => p.estado !== 'pendiente') ?? []

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.clienteId || !detalleValido) return
    registrar.mutate({ ...form, vendedorId: esAdmin ? vendedorId : undefined }, { onSuccess: () => setForm({ clienteId: '', canal: form.canal, detalle: '' }) })
  }

  function tarjeta(p: Pedido) {
    const estado = ESTADOS[p.estado]
    return (
      <li key={p.id} className={`${cardCls} space-y-2 p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-medium text-slate-900">{p.cliente?.nombre ?? 'Cliente'}</p>
            <p className="text-sm text-slate-600">{p.cliente?.direccion}{p.cliente?.telefono ? `, ${p.cliente.telefono}` : ''}</p>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${estado.cls}`}>{estado.texto}</span>
        </div>
        <p className="text-sm text-slate-800">{p.detalle}</p>
        <p className="text-xs text-slate-500">{etiquetaCanal(p.canal)}, {fmtFechaHora(p.creado_en)}{esAdmin && p.vendedor ? `, ${p.vendedor.nombres} ${p.vendedor.apellidos}` : ''}{p.motivo_cierre ? `, ${p.motivo_cierre}` : ''}</p>
        {p.estado === 'pendiente' && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={cerrar.isPending} onClick={() => cerrar.mutate({ id: p.id, entregado: true })}>Marcar entregado</button>
            <button type="button" className={btnQuitarLinea} onClick={() => { cerrar.reset(); setMotivo(''); setCancelando(p) }}>Cancelar pedido</button>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Pedidos</h1>
        <p className="mt-1 text-sm text-slate-600">Pedidos que los clientes hacen por teléfono o WhatsApp. Quedan asignados a un vendedor hasta que se entregan o se cancelan.</p>
      </div>
      {esAdmin && !perfil?.sucursal_id && <SucursalSelector value={sucursalElegida} onChange={(id) => { setSucursal(id); setVendedorId(''); setForm({ ...form, clienteId: '' }) }} />}
      {esAdmin && !sucursalId ? <EstadoVista variante="vacio" mensaje="Elige una sucursal para ver sus pedidos." /> : (
        <>
          <form className={`${cardCls} space-y-4 p-4`} onSubmit={enviar} aria-labelledby="titulo-nuevo-pedido">
            <h2 id="titulo-nuevo-pedido" className="text-base font-semibold text-slate-900">Nuevo pedido</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {esAdmin && (
                <label className={labelCls}>Vendedor
                  <select className={inputCls} value={vendedorId} onChange={(e) => { setVendedorId(e.target.value); setForm({ ...form, clienteId: '' }) }}>
                    <option value="">Selecciona un vendedor...</option>
                    {vendedores.data?.map((v) => <option key={v.id} value={v.id}>{v.nombres} {v.apellidos}</option>)}
                  </select>
                </label>
              )}
              <label className={labelCls}>Cliente
                <select className={inputCls} value={form.clienteId} disabled={esAdmin && !vendedorId} onChange={(e) => setForm({ ...form, clienteId: e.target.value })}>
                  <option value="">Selecciona un cliente...</option>
                  {clientes.data?.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </label>
              <label className={labelCls}>Canal
                <select className={inputCls} value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value })}>
                  {CANALES.map((c) => <option key={c.valor} value={c.valor}>{c.etiqueta}</option>)}
                </select>
              </label>
            </div>
            <label className={labelCls}>Pedido
              <textarea className={inputCls} rows={2} maxLength={500} placeholder="Ej.: 3 bidones 20 L, entregar mañana en la mañana" value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} />
            </label>
            {registrar.error && <p role="alert" className={errorBlockCls}>{registrar.error.message}</p>}
            <div className="flex justify-end">
              <button type="submit" className={btnPrimary} disabled={!form.clienteId || !detalleValido || registrar.isPending}>{registrar.isPending ? 'Guardando...' : 'Registrar pedido'}</button>
            </div>
          </form>

          {cerrar.error && !cancelando && <p role="alert" className={errorBlockCls}>{cerrar.error.message}</p>}
          <section className="space-y-3" aria-labelledby="titulo-pendientes">
            <h2 id="titulo-pendientes" className="text-base font-semibold text-slate-900">Pendientes</h2>
            {pedidos.isPending ? <EstadoVista variante="cargando" mensaje="Cargando pedidos..." />
              : pedidos.error ? <EstadoVista variante="error" mensaje={pedidos.error.message} onReintentar={() => void pedidos.refetch()} />
              : pendientes.length === 0 ? <EstadoVista variante="vacio" mensaje="No hay pedidos pendientes." />
              : <ul className="space-y-3">{pendientes.map(tarjeta)}</ul>}
          </section>
          {cerrados.length > 0 && (
            <section className="space-y-3" aria-labelledby="titulo-cerrados">
              <h2 id="titulo-cerrados" className="text-base font-semibold text-slate-900">Cerrados (últimos 7 días)</h2>
              <ul className="space-y-3">{cerrados.map(tarjeta)}</ul>
            </section>
          )}
        </>
      )}

      <Dialog open={!!cancelando} onClose={() => setCancelando(null)} title="Cancelar pedido" description={cancelando ? `Pedido de ${cancelando.cliente?.nombre ?? 'cliente'}: ${cancelando.detalle}` : ''}>
        <div className="space-y-4">
          <label className={labelCls}>Motivo
            <textarea className={inputCls} rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </label>
          {cerrar.error && <p role="alert" className={errorBlockCls}>{cerrar.error.message}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnSecondary} onClick={() => setCancelando(null)}>Volver</button>
            <button type="button" className={btnDangerOutline} disabled={motivo.trim().length < 5 || cerrar.isPending}
              onClick={() => cancelando && cerrar.mutate({ id: cancelando.id, entregado: false, motivo }, { onSuccess: () => setCancelando(null) })}>Cancelar pedido</button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
