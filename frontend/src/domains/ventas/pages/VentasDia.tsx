import { useState } from 'react'
import { useAuth } from '../../../context/auth-context'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import InputFecha from '../../../components/InputFecha'
import InputNumerico from '../../../components/InputNumerico'
import SucursalSelector from '../../../components/SucursalSelector'
import { formatMiles } from '../../../lib/format'
import { useJornadaSantiago } from '../../../lib/jornada'
import { btnDanger, btnDangerOutline, btnPrimary, btnSecondary, cardCls, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import type { GastoDia, VentaDia } from '../api'
import { useVentasDia } from '../hooks/useVentasDia'

type Objetivo =
  | { tipo: 'venta'; venta: VentaDia }
  | { tipo: 'gasto'; gasto: GastoDia }
  | { tipo: 'descuento'; venta: VentaDia }
  | { tipo: 'rechazo'; gasto: GastoDia }

const TITULOS = { venta: 'Anular venta', gasto: 'Anular gasto', descuento: 'Aplicar descuento', rechazo: 'Rechazar gasto' }
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
const persona = (p: { nombres: string; apellidos: string } | null) => (p ? `${p.nombres} ${p.apellidos}` : 'Vendedor')
const productos = (v: VentaDia) => v.venta_detalles.map((d) => `${d.cantidad} × ${d.producto?.nombre ?? 'Producto'}`).join(', ')
const bruto = (v: VentaDia) => v.venta_detalles.reduce((s, d) => s + Number(d.subtotal), 0)

function Estado({ anulado }: { anulado: boolean }) {
  return anulado
    ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">Anulada</span>
    : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Vigente</span>
}

const TIPO_GASTO: Record<string, string> = { combustible: 'Combustible', averia: 'Avería', otra: 'Otra' }

const ESTADO_GASTO = {
  pendiente: { cls: 'bg-amber-50 text-amber-800', texto: 'Pendiente' },
  aprobado: { cls: 'bg-emerald-50 text-emerald-700', texto: 'Aprobado' },
  rechazado: { cls: 'bg-red-50 text-red-700', texto: 'Rechazado' },
} as const

export default function VentasDia() {
  const { perfil } = useAuth()
  const hoy = useJornadaSantiago()
  const [sucursalElegida, setSucursal] = useState('')
  const [dia, setDia] = useState('')
  const sucursalId = perfil?.sucursal_id ?? sucursalElegida
  const diaVista = dia || hoy
  const esHoy = diaVista === hoy
  const { ventas, gastos, anularVenta, anularGasto, descuento, revisar } = useVentasDia(sucursalId, esHoy ? '' : diaVista)
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null)
  const [motivo, setMotivo] = useState('')
  const [monto, setMonto] = useState<number | null>(null)
  const mutacion = objetivo?.tipo === 'gasto' ? anularGasto
    : objetivo?.tipo === 'descuento' ? descuento
    : objetivo?.tipo === 'rechazo' ? revisar
    : anularVenta
  const motivoValido = motivo.trim().length >= 5 && motivo.trim().length <= 300
  const montoValido = objetivo?.tipo !== 'descuento' || (monto != null && monto >= 0 && monto <= bruto(objetivo.venta))
  const listo = motivoValido && montoValido

  function abrir(o: Objetivo) {
    anularVenta.reset(); anularGasto.reset(); descuento.reset(); revisar.reset()
    setMotivo(''); setMonto(null); setObjetivo(o)
  }
  function confirmar() {
    if (!objetivo || !listo) return
    const cerrar = { onSuccess: () => setObjetivo(null) }
    if (objetivo.tipo === 'venta') anularVenta.mutate({ id: objetivo.venta.id, motivo }, cerrar)
    else if (objetivo.tipo === 'gasto') anularGasto.mutate({ id: objetivo.gasto.id, motivo }, cerrar)
    else if (objetivo.tipo === 'descuento') descuento.mutate({ id: objetivo.venta.id, monto: monto ?? 0, motivo }, cerrar)
    else revisar.mutate({ id: objetivo.gasto.id, aprobar: false, motivo }, cerrar)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Ventas del día</h1>
        <p className="mt-1 text-sm text-slate-600">Revisa ventas y gastos, aprueba los gastos pendientes, aplica descuentos y anula lo que se registró por error. Cada acción queda en la auditoría con su motivo.</p>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        {!perfil?.sucursal_id && <SucursalSelector value={sucursalElegida} onChange={setSucursal} />}
        <div className="w-full sm:w-56">
          <label htmlFor="dia-ventas" className={labelCls}>Día</label>
          <InputFecha id="dia-ventas" className={inputCls} etiquetaCalendario="Elegir día" value={diaVista} max={hoy}
            onChange={(e) => setDia(e.target.value && e.target.value < hoy ? e.target.value : '')} />
        </div>
      </div>
      {!sucursalId ? <EstadoVista variante="vacio" mensaje="Elige una sucursal para ver sus ventas del día." /> : (
        <>
          <section className="space-y-3" aria-labelledby="titulo-ventas">
            <h2 id="titulo-ventas" className="text-base font-semibold text-slate-900">Ventas</h2>
            {ventas.isPending ? <EstadoVista variante="cargando" mensaje="Cargando ventas..." />
              : ventas.error ? <EstadoVista variante="error" mensaje={ventas.error.message} onReintentar={() => void ventas.refetch()} />
              : ventas.data.length === 0 ? <EstadoVista variante="vacio" mensaje={esHoy ? 'Aún no hay ventas hoy.' : 'No hubo ventas ese día.'} />
              : <ul className="space-y-3">{ventas.data.map((venta) => (
                <li key={venta.id} className={`${cardCls} p-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900">{hora(venta.creado_en)}, {persona(venta.vendedor)}</p>
                      <p className="text-sm text-slate-600">{venta.cliente?.nombre ?? 'Cliente'}, {venta.metodo_pago}{venta.folio_documento ? `, ${venta.tipo_documento ?? 'doc.'} ${venta.folio_documento}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-2"><Estado anulado={venta.anulado} /><span className="font-semibold text-slate-900">${formatMiles(venta.total)}</span></div>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{productos(venta)}</p>
                  {!venta.anulado && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={btnSecondary} onClick={() => abrir({ tipo: 'descuento', venta })}>Aplicar descuento</button>
                      <button type="button" className={btnDangerOutline} onClick={() => abrir({ tipo: 'venta', venta })}>Anular venta</button>
                    </div>
                  )}
                </li>))}</ul>}
          </section>

          <section className="space-y-3" aria-labelledby="titulo-gastos">
            <h2 id="titulo-gastos" className="text-base font-semibold text-slate-900">Gastos</h2>
            {gastos.isPending ? <EstadoVista variante="cargando" mensaje="Cargando gastos..." />
              : gastos.error ? <EstadoVista variante="error" mensaje={gastos.error.message} onReintentar={() => void gastos.refetch()} />
              : gastos.data.length === 0 ? <EstadoVista variante="vacio" mensaje={esHoy ? 'Aún no hay gastos hoy.' : 'No hubo gastos ese día.'} />
              : <ul className="space-y-3">{gastos.data.map((gasto) => (
                <li key={gasto.id} className={`${cardCls} space-y-2 p-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900">{hora(gasto.creado_en)}, {persona(gasto.vendedor)}</p>
                      <p className="text-sm text-slate-600">{TIPO_GASTO[gasto.tipo] ?? gasto.tipo}{gasto.motivo ? `, ${gasto.motivo}` : ''}</p>
                      {gasto.motivo_revision && <p className="text-xs text-slate-500">Revisión: {gasto.motivo_revision}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {gasto.anulado ? <Estado anulado />
                        : <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO_GASTO[gasto.estado].cls}`}>{ESTADO_GASTO[gasto.estado].texto}</span>}
                      <span className="font-semibold text-slate-900">${formatMiles(gasto.monto)}</span>
                    </div>
                  </div>
                  {!gasto.anulado && (
                    <div className="flex flex-wrap gap-2">
                      {gasto.estado === 'pendiente' && <>
                        <button type="button" className={btnPrimary} disabled={revisar.isPending}
                          onClick={() => revisar.mutate({ id: gasto.id, aprobar: true })}>Aprobar</button>
                        <button type="button" className={btnSecondary} onClick={() => abrir({ tipo: 'rechazo', gasto })}>Rechazar</button>
                      </>}
                      <button type="button" className={btnDangerOutline} onClick={() => abrir({ tipo: 'gasto', gasto })}>Anular</button>
                    </div>
                  )}
                </li>))}</ul>}
            {revisar.error && !objetivo && <p role="alert" className={errorBlockCls}>{revisar.error.message}</p>}
          </section>
        </>
      )}

      <Dialog open={!!objetivo} onClose={() => setObjetivo(null)}
        title={objetivo ? TITULOS[objetivo.tipo] : ''}
        description={objetivo?.tipo === 'descuento' ? 'El vendedor registra a precio de lista; el descuento lo aplica la administración.'
          : objetivo?.tipo === 'rechazo' ? 'El gasto rechazado no se descuenta al rendir.'
          : 'La anulación no se puede deshacer. El registro se conserva marcado como anulado.'}>
        {objetivo && (
          <div className="space-y-4">
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {objetivo.tipo === 'venta' ? (<>
                <p className="font-medium">Qué pasará:</p>
                <ul className="mt-1 list-disc pl-5">
                  <li>{esHoy ? `Vuelven a la carga de ${persona(objetivo.venta.vendedor)}` : 'Vuelven al stock de bodega (la carga de ese día ya se rindió)'}: {productos(objetivo.venta)}.</li>
                  <li>${formatMiles(objetivo.venta.total)} deja de contar en las ventas y comisiones.</li>
                </ul>
              </>) : objetivo.tipo === 'descuento' ? (
                <p>Venta de ${formatMiles(bruto(objetivo.venta))} a precio de lista. El descuento reemplaza al actual y recalcula el total.</p>
              ) : objetivo.tipo === 'rechazo' ? (
                <p>${formatMiles(objetivo.gasto.monto)} de {persona(objetivo.gasto.vendedor)} queda rechazado.</p>
              ) : <p>${formatMiles(objetivo.gasto.monto)} de {persona(objetivo.gasto.vendedor)} deja de contar en los gastos.</p>}
            </div>
            {objetivo.tipo === 'descuento' && (
              <div>
                <label htmlFor="monto-descuento" className={labelCls}>Descuento (CLP)</label>
                <InputNumerico id="monto-descuento" value={monto ?? 0} onChange={(valor) => setMonto(valor ?? null)} conFlechas={false} />
                {!montoValido && <p className="mt-1 text-xs text-red-700">Debe estar entre 0 y ${formatMiles(bruto(objetivo.venta))}.</p>}
              </div>
            )}
            <div>
              <label htmlFor="motivo-anulacion" className={labelCls}>Motivo</label>
              <textarea id="motivo-anulacion" className={inputCls} rows={3} maxLength={300} value={motivo}
                onChange={(event) => setMotivo(event.target.value)} aria-describedby="motivo-ayuda" />
              <p id="motivo-ayuda" className="mt-1 text-xs text-slate-500">Entre 5 y 300 caracteres. Por ejemplo: "Venta registrada dos veces".</p>
            </div>
            {mutacion.error && <p role="alert" className={errorBlockCls}>{mutacion.error.message}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecondary} onClick={() => setObjetivo(null)}>Cancelar</button>
              <button type="button" className={objetivo.tipo === 'descuento' ? btnPrimary : btnDanger} disabled={!listo || mutacion.isPending} onClick={confirmar}>
                {mutacion.isPending ? 'Guardando...'
                  : objetivo.tipo === 'descuento' ? 'Aplicar descuento'
                  : objetivo.tipo === 'rechazo' ? 'Rechazar gasto'
                  : 'Confirmar anulación'}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
