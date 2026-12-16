import { useState } from 'react'
import { useAuth } from '../../../context/auth-context'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import SucursalSelector from '../../../components/SucursalSelector'
import { formatMiles } from '../../../lib/format'
import { btnDanger, btnDangerOutline, btnSecondary, cardCls, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import type { GastoDia, VentaDia } from '../api'
import { useVentasDia } from '../hooks/useVentasDia'

type Objetivo = { tipo: 'venta'; venta: VentaDia } | { tipo: 'gasto'; gasto: GastoDia }

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
const persona = (p: { nombres: string; apellidos: string } | null) => (p ? `${p.nombres} ${p.apellidos}` : 'Vendedor')

function Estado({ anulado }: { anulado: boolean }) {
  return anulado
    ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">Anulada</span>
    : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Vigente</span>
}

export default function VentasDia() {
  const { perfil } = useAuth()
  const [sucursalElegida, setSucursal] = useState('')
  const sucursalId = perfil?.sucursal_id ?? sucursalElegida
  const { ventas, gastos, anularVenta, anularGasto } = useVentasDia(sucursalId)
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null)
  const [motivo, setMotivo] = useState('')
  const mutacion = objetivo?.tipo === 'gasto' ? anularGasto : anularVenta
  const motivoValido = motivo.trim().length >= 5 && motivo.trim().length <= 300

  function abrir(o: Objetivo) { anularVenta.reset(); anularGasto.reset(); setMotivo(''); setObjetivo(o) }
  function confirmar() {
    if (!objetivo || !motivoValido) return
    const id = objetivo.tipo === 'venta' ? objetivo.venta.id : objetivo.gasto.id
    mutacion.mutate({ id, motivo }, { onSuccess: () => setObjetivo(null) })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ventas del día</h1>
        <p className="mt-1 text-sm text-slate-600">Revisa las ventas y gastos de hoy y anula los que se registraron por error. La anulación queda en la auditoría con su motivo.</p>
      </div>
      {!perfil?.sucursal_id && <SucursalSelector value={sucursalElegida} onChange={setSucursal} />}
      {!sucursalId ? <EstadoVista variante="vacio" mensaje="Elige una sucursal para ver sus ventas del día." /> : (
        <>
          <section className="space-y-3" aria-labelledby="titulo-ventas">
            <h2 id="titulo-ventas" className="text-base font-semibold text-slate-900">Ventas</h2>
            {ventas.isPending ? <EstadoVista variante="cargando" mensaje="Cargando ventas..." />
              : ventas.error ? <EstadoVista variante="error" mensaje={ventas.error.message} onReintentar={() => void ventas.refetch()} />
              : ventas.data.length === 0 ? <EstadoVista variante="vacio" mensaje="Aún no hay ventas hoy." />
              : <ul className="space-y-3">{ventas.data.map((venta) => (
                <li key={venta.id} className={`${cardCls} p-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900">{hora(venta.creado_en)} · {persona(venta.vendedor)}</p>
                      <p className="text-sm text-slate-600">{venta.cliente?.nombre ?? 'Cliente'} · {venta.metodo_pago}{venta.folio_documento ? ` · ${venta.tipo_documento ?? 'doc.'} ${venta.folio_documento}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-2"><Estado anulado={venta.anulado} /><span className="font-semibold text-slate-900">${formatMiles(venta.total)}</span></div>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{venta.venta_detalles.map((d) => `${d.cantidad} × ${d.producto?.nombre ?? 'Producto'}`).join(', ')}</p>
                  {!venta.anulado && <button type="button" className={`${btnDangerOutline} mt-3`} onClick={() => abrir({ tipo: 'venta', venta })}>Anular venta</button>}
                </li>))}</ul>}
          </section>

          <section className="space-y-3" aria-labelledby="titulo-gastos">
            <h2 id="titulo-gastos" className="text-base font-semibold text-slate-900">Gastos</h2>
            {gastos.isPending ? <EstadoVista variante="cargando" mensaje="Cargando gastos..." />
              : gastos.error ? <EstadoVista variante="error" mensaje={gastos.error.message} onReintentar={() => void gastos.refetch()} />
              : gastos.data.length === 0 ? <EstadoVista variante="vacio" mensaje="Aún no hay gastos hoy." />
              : <ul className="space-y-3">{gastos.data.map((gasto) => (
                <li key={gasto.id} className={`${cardCls} flex flex-wrap items-center justify-between gap-2 p-4`}>
                  <div>
                    <p className="font-medium text-slate-900">{hora(gasto.creado_en)} · {persona(gasto.vendedor)}</p>
                    <p className="text-sm text-slate-600">{gasto.tipo}{gasto.motivo ? ` · ${gasto.motivo}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Estado anulado={gasto.anulado} /><span className="font-semibold text-slate-900">${formatMiles(gasto.monto)}</span>
                    {!gasto.anulado && <button type="button" className={btnDangerOutline} onClick={() => abrir({ tipo: 'gasto', gasto })}>Anular</button>}
                  </div>
                </li>))}</ul>}
          </section>
        </>
      )}

      <Dialog open={!!objetivo} onClose={() => setObjetivo(null)}
        title={objetivo?.tipo === 'gasto' ? 'Anular gasto' : 'Anular venta'}
        description="La anulación no se puede deshacer. El registro se conserva marcado como anulado.">
        {objetivo && (
          <div className="space-y-4">
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {objetivo.tipo === 'venta' ? (<>
                <p className="font-medium">Qué pasará:</p>
                <ul className="mt-1 list-disc pl-5">
                  <li>Vuelven a la carga de {persona(objetivo.venta.vendedor)}: {objetivo.venta.venta_detalles.map((d) => `${d.cantidad} × ${d.producto?.nombre ?? 'Producto'}`).join(', ')}.</li>
                  <li>${formatMiles(objetivo.venta.total)} deja de contar en las ventas y comisiones del día.</li>
                </ul>
              </>) : <p>${formatMiles(objetivo.gasto.monto)} de {persona(objetivo.gasto.vendedor)} deja de contar en los gastos del día.</p>}
            </div>
            <div>
              <label htmlFor="motivo-anulacion" className={labelCls}>Motivo de la anulación</label>
              <textarea id="motivo-anulacion" className={inputCls} rows={3} maxLength={300} value={motivo}
                onChange={(event) => setMotivo(event.target.value)} aria-describedby="motivo-ayuda" />
              <p id="motivo-ayuda" className="mt-1 text-xs text-slate-500">Entre 5 y 300 caracteres. Por ejemplo: "Venta registrada dos veces".</p>
            </div>
            {mutacion.error && <p role="alert" className={errorBlockCls}>{mutacion.error.message}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecondary} onClick={() => setObjetivo(null)}>Cancelar</button>
              <button type="button" className={btnDanger} disabled={!motivoValido || mutacion.isPending} onClick={confirmar}>
                {mutacion.isPending ? 'Anulando...' : 'Confirmar anulación'}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
