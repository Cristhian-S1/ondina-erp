import { useState } from 'react'
import Dialog from '../../../components/Dialog'
import EstadoVista from '../../../components/EstadoVista'
import { useAuth } from '../../../context/auth-context'
import { fmtFecha } from '../../../lib/format'
import { btnDangerOutline, btnPrimary, btnSecondary, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import { useComodatos, useGestionComodatos, useReasignarClientes } from '../hooks/useFichaCliente'
import { useVendedoresSucursal } from '../hooks/useVendedoresSucursal'
import type { ClienteCartera } from '../types'

const DIAS: Record<string, string> = { lun: 'lunes', mar: 'martes', mie: 'miércoles', jue: 'jueves', vie: 'viernes', sab: 'sábado', dom: 'domingo' }

interface Props {
  cliente: ClienteCartera | null
  // Sucursal y vendedor actuales: la administración reasigna dentro de la misma sucursal.
  sucursalId?: string
  vendedorId?: string
  onClose: () => void
  onEditar: (cliente: ClienteCartera) => void
}

// #141: ficha del cliente con los bienes en comodato y, para administración, retiro y reasignación.
export default function FichaCliente({ cliente, sucursalId, vendedorId, onClose, onEditar }: Props) {
  const { perfil } = useAuth()
  const esAdmin = perfil?.rol === 'administrador'
  const comodatos = useComodatos(cliente?.id ?? null)
  const { registrar, retirar } = useGestionComodatos(cliente?.id ?? null)
  const reasignar = useReasignarClientes()
  const vendedores = useVendedoresSucursal(esAdmin ? sucursalId : undefined)
  const [descripcion, setDescripcion] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [retirando, setRetirando] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [destino, setDestino] = useState('')

  if (!cliente) return null
  const cantidadNumero = Number(cantidad)
  const comodatoValido = descripcion.trim().length >= 2 && Number.isInteger(cantidadNumero) && cantidadNumero >= 1 && cantidadNumero <= 1000
  const otrosVendedores = (vendedores.data ?? []).filter((v) => v.id !== vendedorId)
  const dato = (etiqueta: string, valor: string | number | null | undefined) => (
    <div className="flex justify-between gap-3"><dt className="text-slate-600">{etiqueta}</dt><dd className="text-right text-slate-900">{valor === null || valor === undefined || valor === '' ? '—' : valor}</dd></div>
  )

  return (
    <Dialog open={!!cliente} onClose={onClose} title={`Ficha de ${cliente.nombre}`}>
      <div className="space-y-5">
        <dl className="space-y-1 text-sm">
          {dato('RUT', cliente.rut)}
          {dato('Local', cliente.nombre_local)}
          {dato('Dueño', cliente.nombre_dueno)}
          {dato('Dirección', cliente.direccion)}
          {dato('Teléfono', cliente.telefono)}
          {dato('Días de visita', cliente.dias_visita.map((d) => DIAS[d] ?? d).join(', '))}
          {dato('Bidones de la empresa', cliente.bidones_en_cliente)}
        </dl>
        {cliente.latitud != null && cliente.longitud != null
          ? <a className="text-sm font-medium text-brand-700 underline" target="_blank" rel="noreferrer"
              href={`https://www.openstreetmap.org/?mlat=${cliente.latitud}&mlon=${cliente.longitud}#map=18/${cliente.latitud}/${cliente.longitud}`}>Ver ubicación en el mapa</a>
          : cliente.direccion && <a className="text-sm font-medium text-brand-700 underline" target="_blank" rel="noreferrer"
              href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(cliente.direccion)}`}>Buscar la dirección en el mapa</a>}
        <button type="button" className={btnSecondary} onClick={() => onEditar(cliente)}>Editar ficha</button>

        <section className="space-y-3">
          <h3 className="text-base font-semibold text-slate-900">Bienes en comodato</h3>
          {comodatos.isPending ? <EstadoVista variante="cargando" mensaje="Cargando bienes..." />
            : comodatos.error ? <EstadoVista variante="error" mensaje={comodatos.error.message} onReintentar={() => void comodatos.refetch()} />
            : comodatos.data.length === 0 ? <p className="text-sm text-slate-600">No tiene bienes en comodato.</p>
            : <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {comodatos.data.map((b) => (
                  <li key={b.id} className="space-y-2 px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={b.retirado_en ? 'text-slate-500 line-through' : 'text-slate-900'}>{b.cantidad} × {b.descripcion}</span>
                      <span className="text-xs text-slate-600">{b.retirado_en ? `Retirado ${fmtFecha(b.retirado_en)}: ${b.motivo_retiro}` : `Entregado ${fmtFecha(b.entregado_en)}`}</span>
                    </div>
                    {esAdmin && !b.retirado_en && (retirando === b.id ? (
                      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); retirar.mutate({ id: b.id, motivo: motivo.trim() }, { onSuccess: () => { setRetirando(null); setMotivo('') } }) }}>
                        <label className={`${labelCls} flex-1`}>Motivo del retiro<input className={inputCls} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} /></label>
                        <button type="submit" className={btnDangerOutline} disabled={motivo.trim().length < 3 || retirar.isPending}>Confirmar retiro</button>
                        <button type="button" className={btnSecondary} onClick={() => setRetirando(null)}>Cancelar</button>
                      </form>
                    ) : <button type="button" className={btnDangerOutline} onClick={() => { setRetirando(b.id); setMotivo('') }}>Registrar retiro</button>)}
                  </li>
                ))}
              </ul>}
          {retirar.error && <p role="alert" className={errorBlockCls}>{retirar.error.message}</p>}
          {(
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (comodatoValido) registrar.mutate({ descripcion: descripcion.trim(), cantidad: cantidadNumero }, { onSuccess: () => { setDescripcion(''); setCantidad('1') } }) }}>
              <label className={`${labelCls} flex-1`}>Bien entregado<input className={inputCls} value={descripcion} maxLength={120} placeholder="Ej.: dispensador frío/calor" onChange={(e) => setDescripcion(e.target.value)} /></label>
              <label className={`${labelCls} w-24`}>Cantidad<input className={inputCls} type="number" inputMode="numeric" min={1} max={1000} value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></label>
              <button type="submit" className={btnPrimary} disabled={!comodatoValido || registrar.isPending}>{registrar.isPending ? 'Guardando...' : 'Agregar'}</button>
            </form>
          )}
          {registrar.error && <p role="alert" className={errorBlockCls}>{registrar.error.message}</p>}
        </section>

        {esAdmin && (
          <section className="space-y-2">
            <h3 className="text-base font-semibold text-slate-900">Reasignar a otro vendedor</h3>
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (destino) reasignar.mutate({ clienteIds: [cliente.id], destinos: [destino] }, { onSuccess: onClose }) }}>
              <label className={`${labelCls} flex-1`}>Vendedor de destino
                <select className={inputCls} value={destino} onChange={(e) => setDestino(e.target.value)}>
                  <option value="">Selecciona un vendedor...</option>
                  {otrosVendedores.map((v) => <option key={v.id} value={v.id}>{v.nombres} {v.apellidos}</option>)}
                </select>
              </label>
              <button type="submit" className={btnPrimary} disabled={!destino || reasignar.isPending}>Reasignar</button>
            </form>
            {reasignar.error && <p role="alert" className={errorBlockCls}>{reasignar.error.message}</p>}
          </section>
        )}
      </div>
    </Dialog>
  )
}
