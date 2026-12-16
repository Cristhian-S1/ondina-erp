import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import Dialog from '../../../components/Dialog'
import { btnPrimary, btnSecondary, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import { registrarVisitaSinCompra } from '../api'

const MOTIVOS_VISITA = [
  { valor: 'no_estaba', etiqueta: 'No estaba' },
  { valor: 'tenia_stock', etiqueta: 'Tenía stock' },
  { valor: 'cerrado', etiqueta: 'Local cerrado' },
  { valor: 'sin_dinero', etiqueta: 'Sin dinero' },
  { valor: 'otro', etiqueta: 'Otro' },
] as const
type MotivoVisita = (typeof MOTIVOS_VISITA)[number]['valor']

// #142: the seller logs a visit where the customer did not buy, with the reason.
export default function VisitaSinCompra({ cliente, onClose, onRegistrada }: {
  cliente: { id: string; nombre: string } | null
  onClose: () => void
  onRegistrada: (nombre: string) => void
}) {
  const [motivo, setMotivo] = useState<MotivoVisita>('no_estaba')
  const [observacion, setObservacion] = useState('')
  const registrar = useMutation({
    mutationFn: ({ id }: { id: string }) => registrarVisitaSinCompra(id, motivo, observacion),
  })
  const valido = motivo !== 'otro' || observacion.trim().length > 0

  function cerrar() {
    setMotivo('no_estaba'); setObservacion(''); registrar.reset(); onClose()
  }
  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!cliente || !valido) return
    registrar.mutate({ id: cliente.id }, { onSuccess: () => { onRegistrada(cliente.nombre); cerrar() } })
  }

  return (
    <Dialog open={!!cliente} onClose={cerrar} title="Visita sin compra" description={cliente ? `Registra por qué ${cliente.nombre} no compró hoy.` : ''}>
      <form className="space-y-4" onSubmit={enviar}>
        <label className={labelCls}>Motivo
          <select className={inputCls} value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoVisita)}>
            {MOTIVOS_VISITA.map((m) => <option key={m.valor} value={m.valor}>{m.etiqueta}</option>)}
          </select>
        </label>
        <label className={labelCls}>Observación{motivo === 'otro' ? '' : ' (opcional)'}
          <textarea className={inputCls} rows={2} maxLength={200} value={observacion} onChange={(e) => setObservacion(e.target.value)} />
        </label>
        {registrar.error && <p role="alert" className={errorBlockCls}>{registrar.error.message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={cerrar}>Cancelar</button>
          <button type="submit" className={btnPrimary} disabled={!valido || registrar.isPending}>{registrar.isPending ? 'Guardando...' : 'Registrar visita'}</button>
        </div>
      </form>
    </Dialog>
  )
}
