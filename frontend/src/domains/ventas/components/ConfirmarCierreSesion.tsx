import Dialog from '../../../components/Dialog'
import { btnDanger, btnSecondary } from '../../../lib/ui'

// #172: al cerrar sesión con ventas guardadas sin señal, el vendedor decide si las descarta.
// Cargado de forma diferida desde el layout, solo cuando hay ventas pendientes.
export default function ConfirmarCierreSesion({ pendientes, onCancelar, onDescartar }: {
  pendientes: number
  onCancelar: () => void
  onDescartar: () => void
}) {
  return (
    <Dialog open onClose={onCancelar} title="Tienes ventas sin enviar"
      description={`Hay ${pendientes} venta(s) guardada(s) en este teléfono que aún no llegan al sistema. Si cierras sesión ahora se borrarán y tendrás que registrarlas de nuevo.`}>
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className={btnSecondary} onClick={onCancelar}>Volver y enviarlas</button>
        <button type="button" className={btnDanger} onClick={onDescartar}>Borrarlas y cerrar sesión</button>
      </div>
    </Dialog>
  )
}
