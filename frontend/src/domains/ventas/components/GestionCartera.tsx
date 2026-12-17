import { useState } from 'react'
import Dialog from '../../../components/Dialog'
import { btnPrimary, btnSecondary, errorBlockCls, inputCls, labelCls } from '../../../lib/ui'
import { useImportarClientes, useReasignarClientes } from '../hooks/useFichaCliente'
import { useVendedoresSucursal } from '../hooks/useVendedoresSucursal'
import { COLUMNAS, leerFilasImportacion } from '../importacion'

interface Props {
  modo: 'reasignar' | 'importar' | null
  sucursalId: string
  vendedorId: string
  vendedorNombre: string
  onClose: () => void
}

// #141, administración: repartir la cartera de un vendedor que se va y cargar la cartera en papel.
export default function GestionCartera({ modo, sucursalId, vendedorId, vendedorNombre, onClose }: Props) {
  const vendedores = useVendedoresSucursal(sucursalId)
  const reasignar = useReasignarClientes()
  const importar = useImportarClientes()
  const [destinos, setDestinos] = useState<string[]>([])
  const [texto, setTexto] = useState('')
  const [hecho, setHecho] = useState('')
  const filas = leerFilasImportacion(texto)
  const otros = (vendedores.data ?? []).filter((v) => v.id !== vendedorId)

  return (
    <Dialog open={!!modo} onClose={onClose} title={modo === 'reasignar' ? `Repartir la cartera de ${vendedorNombre}` : `Importar clientes para ${vendedorNombre}`}>
      {hecho ? (
        <div className="space-y-4">
          <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{hecho}</p>
          <button type="button" className={btnSecondary} onClick={onClose}>Cerrar</button>
        </div>
      ) : modo === 'reasignar' ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); reasignar.mutate({ origen: vendedorId, destinos }, { onSuccess: (n) => setHecho(`${n} clientes repartidos entre ${destinos.length} vendedor(es).`) }) }}>
          <p className="text-sm text-slate-600">Todos sus clientes activos se reparten en orden entre los vendedores que elijas.</p>
          <fieldset className="space-y-2">
            <legend className={labelCls}>Vendedores de destino</legend>
            {otros.length === 0 && <p className="text-sm text-slate-600">No hay otros vendedores activos en la sucursal.</p>}
            {otros.map((v) => (
              <label key={v.id} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={destinos.includes(v.id)}
                  onChange={(e) => setDestinos(e.target.checked ? [...destinos, v.id] : destinos.filter((d) => d !== v.id))} />
                {v.nombres} {v.apellidos}
              </label>
            ))}
          </fieldset>
          {reasignar.error && <p role="alert" className={errorBlockCls}>{reasignar.error.message}</p>}
          <button type="submit" className={btnPrimary} disabled={destinos.length === 0 || reasignar.isPending}>{reasignar.isPending ? 'Repartiendo...' : 'Repartir cartera'}</button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); importar.mutate({ vendedorId, filas }, { onSuccess: (n) => setHecho(`${n} clientes importados.`) }) }}>
          <p className="text-sm text-slate-600">Pega una fila por cliente, con columnas separadas por punto y coma: {COLUMNAS.join(';')}. Nombre y dirección son obligatorios; se importa todo o nada (máximo 500).</p>
          <label className={labelCls}>Clientes
            <textarea className={`${inputCls} min-h-40 font-mono`} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          <p role="status" className="text-sm text-slate-600">{filas.length} fila(s) listas para importar.</p>
          {importar.error && <p role="alert" className={errorBlockCls}>{importar.error.message}</p>}
          <button type="submit" className={btnPrimary} disabled={filas.length === 0 || filas.length > 500 || importar.isPending}>{importar.isPending ? 'Importando...' : 'Importar'}</button>
        </form>
      )}
    </Dialog>
  )
}
