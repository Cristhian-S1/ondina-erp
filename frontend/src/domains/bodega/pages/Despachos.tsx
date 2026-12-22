import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Toast } from '../../../components/Toast'
import { useToast } from '../../../components/toast-utils'
import { useAuth } from '../../../context/auth-context'
import { btnPrimary, btnSecondary, cardCls } from '../../../lib/ui'
import EstadoVista from '../../../components/EstadoVista'
import AmbitoBodega from '../components/AmbitoBodega'
import FiltrosHistorialDespachos from '../components/FiltrosHistorialDespachos'
import HistorialDespachos from '../components/HistorialDespachos'
import DevolucionesHistorialDespachos from '../components/DevolucionesHistorialDespachos'
import ModalNuevoDespacho from '../components/ModalNuevoDespacho'
import ModalAjusteDespacho from '../components/ModalAjusteDespacho'
import type { ResultadoAjusteDespacho } from '../api'
import type { FiltroDia } from '../components/despachos.types'
import { useDatosBodega } from '../hooks/useDatosBodega'
import { useVentanaServidor } from '../hooks/useVentanaServidor'
import Paginacion from '../../../components/Paginacion'
import { usePaginaBodega } from '../hooks/usePaginaBodega'
import { filtrosHistorial } from '../hooks/filtrosHistorial'
import { useJornadaSantiago } from '../../../lib/jornada'
import DialogoAnulacion from '../../../components/DialogoAnulacion'
import { formatMiles } from '../../../lib/format'
import { anularDespacho } from '../api'
import type { PaginaDespachos } from '../components/despachos.types'

export default function Despachos() {
  return <AmbitoBodega>{(sucursalId, setOcupado) => <DespachosSucursal sucursalId={sucursalId} setOcupado={setOcupado} />}</AmbitoBodega>
}

function DespachosSucursal({ sucursalId, setOcupado }: { sucursalId: string; setOcupado: (ocupado: boolean) => void }) {
  const { perfil } = useAuth()
  const navigate = useNavigate()
  const recursos = useDatosBodega(sucursalId, true)
  // Se pide al cargar la página; las pistas de ventana lo leen de la caché.
  useVentanaServidor()
  const jornada = useJornadaSantiago()
  const { vendedoresHistorial = [], productos = [], tiposEmpaque = [] } = recursos.data ?? {}
  const [modalOpen, setModalOpen] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [despachoExpandido, setDespachoExpandido] = useState<string | null>(null)
  const [despachoAjuste, setDespachoAjuste] = useState<string | null>(null)
  // Expiración informada por la RPC por despacho: afina la pista de la ventana tras un ajuste.
  const [ventanasAjuste, setVentanasAjuste] = useState<Record<string, string>>({})
  const [diaFiltro, setDiaFiltro] = useState<FiltroDia>('hoy')
  const [fechaSeleccionada, setFechaSeleccionada] = useState('')
  const [vendedorFiltro, setVendedorFiltro] = useState('')
  const historial = usePaginaBodega(sucursalId, filtrosHistorial(jornada, diaFiltro, fechaSeleccionada, vendedorFiltro), vendedoresHistorial)
  const datos = { isPending: recursos.isPending || historial.isPending,
    isError: recursos.isError || historial.isError, data: recursos.data && historial.data }
  const load = () => historial.actualizar()
  const { toast, mostrar, cerrar } = useToast()
  const [anulando, setAnulando] = useState<PaginaDespachos['despachos'][number] | null>(null)
  const [anulacion, setAnulacion] = useState<{ pendiente: boolean; error: string | null }>({ pendiente: false, error: null })
  async function confirmarAnulacion(motivo: string) {
    if (!anulando) return
    setAnulacion({ pendiente: true, error: null })
    try {
      await anularDespacho(anulando.id, motivo)
      setAnulando(null)
      setAnulacion({ pendiente: false, error: null })
      mostrar('Despacho anulado.')
      await load()
    } catch (e) {
      setAnulacion({ pendiente: false, error: e instanceof Error ? e.message : 'No se pudo anular el despacho.' })
    }
  }

  const despachoParaAjustar = historial.data?.despachos.find(d => d.id === despachoAjuste)
  async function alAjustar(resultado: ResultadoAjusteDespacho | null) {
    if (resultado) setVentanasAjuste(prev => ({ ...prev, [resultado.despachoId]: resultado.ventanaExpiraEn }))
    mostrar('Productos agregados al despacho.')
    await load()
  }

  const errorCompleto = datos.isError && !datos.data
  const vistaBloqueada = errorCompleto || datos.isPending

  return (
    <div className="space-y-6">
      <Toast toast={toast} onClose={cerrar} />
      {vistaBloqueada ? (
        errorCompleto
          ? <EstadoVista variante="error" mensaje="No fue posible cargar los despachos. Inténtalo de nuevo." onReintentar={() => void load()} />
          : <EstadoVista variante="cargando" />
      ) : <>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Despachos</h1>
            <p className="mt-1 text-sm text-slate-600">
              Registra salidas hacia vendedores y devoluciones de productos o envases.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" className={btnSecondary} onClick={() => navigate('/devoluciones')}>Devoluciones</button>
            <button type="button" className={btnPrimary} onClick={() => { cerrar(); setModalOpen(true) }}>Nuevo despacho</button>
          </div>
        </div>
        {!modalOpen && datos.isError && (<div role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">No fue posible actualizar. Se conservan los últimos datos disponibles. <button type="button" className={btnSecondary} onClick={() => void load()}>Reintentar</button></div>)}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className={`${cardCls} min-w-0`}>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Últimos despachos</h2>
              <span className="text-xs text-slate-600">{historial.data?.total ?? 0} {historial.data?.total === 1 ? 'registro' : 'registros'}</span>
            </div>
            <FiltrosHistorialDespachos esAdmin={perfil?.rol === 'administrador'} diaFiltro={diaFiltro}
              fechaSeleccionada={fechaSeleccionada} vendedorFiltro={vendedorFiltro} vendedores={vendedoresHistorial}
              setDiaFiltro={setDiaFiltro} setFechaSeleccionada={setFechaSeleccionada}
              setVendedorFiltro={setVendedorFiltro} setDespachoExpandido={setDespachoExpandido} />
            <HistorialDespachos pagina={historial.data} productos={productos} tiposEmpaque={tiposEmpaque}
              despachoExpandido={despachoExpandido} setDespachoExpandido={setDespachoExpandido}
              onDevolucion={() => navigate('/devoluciones')}
              onAnular={perfil?.rol === 'administrador' ? (d) => { setAnulacion({ pendiente: false, error: null }); setAnulando(d) } : undefined}
              ventanasAjuste={ventanasAjuste} onAgregarProductos={id => { cerrar(); setDespachoAjuste(id) }} />
            <Paginacion pagina={historial.pagina} total={historial.data?.total ?? 0}
              onCambiar={historial.setPagina} cargando={historial.isFetching || enviando} etiqueta="Paginación de despachos" />
          </section>
          {!!historial.data?.despachos.length && <DevolucionesHistorialDespachos pagina={historial.data} productos={productos} tiposEmpaque={tiposEmpaque} />}
        </div>
      </>}
      <DialogoAnulacion key={anulando?.id ?? "cerrado"} abierto={!!anulando} titulo="Anular despacho" pendiente={anulacion.pendiente} error={anulacion.error}
        onCerrar={() => setAnulando(null)} onConfirmar={(motivo) => void confirmarAnulacion(motivo)}
        impacto={anulando && <p>Vuelven a bodega las {formatMiles(anulando.totalUnidades)} unidades despachadas a {anulando.vendedorNombre}, menos lo ya devuelto, y se descuentan de su carga. Solo se puede anular un despacho del día que el vendedor aún no haya vendido.</p>} />
      <ModalAjusteDespacho despacho={vistaBloqueada ? null : despachoParaAjustar ?? null} expiraEn={despachoAjuste ? ventanasAjuste[despachoAjuste] : undefined}
        recursos={recursos.data} onClose={() => setDespachoAjuste(null)} onAjustado={alAjustar}
        setOcupado={valor => { setEnviando(valor); setOcupado(valor) }} />
      <ModalNuevoDespacho open={modalOpen && !vistaBloqueada} sucursalId={sucursalId} recursos={recursos.data}
        errorLectura={datos.isError} onClose={() => setModalOpen(false)} onActualizar={load}
        setOcupado={valor => { setEnviando(valor); setOcupado(valor) }}
        onRegistrado={async () => { mostrar('Despacho registrado.'); await load() }} />
    </div>
  )
}
