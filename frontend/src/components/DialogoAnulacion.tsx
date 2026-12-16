import { useState } from 'react'
import type { ReactNode } from 'react'
import Dialog from './Dialog'
import { btnDanger, btnSecondary, errorBlockCls, inputCls, labelCls } from '../lib/ui'

// Shared confirmation for HU-13 cancellations: shows the impact and asks for a 5–300 char reason.
export default function DialogoAnulacion({ abierto, titulo, impacto, pendiente, error, onCerrar, onConfirmar }: {
  abierto: boolean
  titulo: string
  impacto: ReactNode
  pendiente: boolean
  error: string | null
  onCerrar: () => void
  onConfirmar: (motivo: string) => void
}) {
  const [motivo, setMotivo] = useState('')
  const valido = motivo.trim().length >= 5 && motivo.trim().length <= 300
  return (
    <Dialog open={abierto} onClose={() => { setMotivo(''); onCerrar() }} title={titulo}
      description="La anulación no se puede deshacer. El registro se conserva marcado como anulado.">
      <div className="space-y-4">
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{impacto}</div>
        <div>
          <label htmlFor="motivo-anulacion-registro" className={labelCls}>Motivo de la anulación</label>
          <textarea id="motivo-anulacion-registro" className={inputCls} rows={3} maxLength={300} value={motivo}
            onChange={(e) => setMotivo(e.target.value)} aria-describedby="motivo-anulacion-ayuda" />
          <p id="motivo-anulacion-ayuda" className="mt-1 text-xs text-slate-500">Entre 5 y 300 caracteres.</p>
        </div>
        {error && <p role="alert" className={errorBlockCls}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={() => { setMotivo(''); onCerrar() }}>Cancelar</button>
          <button type="button" className={btnDanger} disabled={!valido || pendiente} onClick={() => onConfirmar(motivo.trim())}>
            {pendiente ? 'Anulando...' : 'Confirmar anulación'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
