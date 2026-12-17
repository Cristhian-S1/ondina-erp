import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import CampoFormulario from '../../../components/CampoFormulario'
import EstadoVista from '../../../components/EstadoVista'
import Dialog from '../../../components/Dialog'
import SucursalSelector from '../../../components/SucursalSelector'
import { useCrearCliente } from '../hooks/useCrearCliente'
import { useActualizarCliente } from '../hooks/useFichaCliente'
import { useVendedoresSucursal } from '../hooks/useVendedoresSucursal'
import { useAuth } from '../../../context/auth-context'
import { crearClienteSchema, DIAS_VISITA, type CrearClienteForm, type CrearClienteInput } from '../schemas'
import { btnPrimary, btnSecondary } from '../../../lib/ui'
import { mensajeErrorSupabase } from '../../../lib/errors'
import { Toast } from '../../../components/Toast'
import { useToast } from '../../../components/toast-utils'
import type { ClienteCartera, TipoCliente } from '../types'

const TIPOS: { value: TipoCliente; label: string }[] = [
  { value: 'minorista', label: 'Minorista' },
  { value: 'mayorista', label: 'Mayorista' },
  { value: 'ocasional', label: 'Ocasional' },
  { value: 'departamento', label: 'Departamento' },
]

const DIA_ETIQUETA: Record<(typeof DIAS_VISITA)[number], string> = {
  lun: 'Lun', mar: 'Mar', mie: 'Mié', jue: 'Jue', vie: 'Vie', sab: 'Sáb', dom: 'Dom',
}

const ORDEN_CAMPOS = ['vendedor_id', 'nombre', 'direccion', 'telefono', 'numero_local', 'rut', 'bidones_en_cliente', 'nombre_local', 'nombre_dueno', 'dias_visita', 'tipo'] as const

function valoresIniciales(cliente: ClienteCartera | null | undefined, vendedorId: string): CrearClienteForm {
  return {
    nombre: cliente?.nombre ?? '',
    direccion: cliente?.direccion ?? '',
    telefono: cliente?.telefono ?? '',
    numero_local: cliente?.numero_local ?? '',
    tipo: (cliente?.tipo as TipoCliente | undefined) ?? 'minorista',
    rut: cliente?.rut ?? '',
    nombre_local: cliente?.nombre_local ?? '',
    nombre_dueno: cliente?.nombre_dueno ?? '',
    dias_visita: (cliente?.dias_visita ?? []) as CrearClienteForm['dias_visita'],
    bidones_en_cliente: cliente?.bidones_en_cliente ?? 0,
    latitud: cliente?.latitud ?? null,
    longitud: cliente?.longitud ?? null,
    vendedor_id: vendedorId,
  }
}

interface Props {
  open: boolean
  onClose: () => void
  sucursalId?: string
  vendedorId?: string
  onCreated?: (vendedorId: string) => void
  // #141: con un cliente, el diálogo edita su ficha en vez de crear uno nuevo.
  cliente?: ClienteCartera | null
}

export default function RegistrarCliente({ open, onClose, sucursalId: sucursalExterna, vendedorId, onCreated, cliente }: Props) {
  const editando = !!cliente
  const { perfil } = useAuth()
  const esAdmin = perfil?.rol === 'administrador'
  const [sucursalLocal, setSucursalLocal] = useState('')
  const sucursalId = sucursalExterna ?? sucursalLocal
  const vendedores = useVendedoresSucursal(sucursalId)
  const crear = useCrearCliente(sucursalId)
  const actualizar = useActualizarCliente()
  const [ubicacionError, setUbicacionError] = useState('')
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false)
  const { toast, mostrar, cerrar } = useToast()
  const { reset: resetCreacion } = crear
  const registrado = (crear.isSuccess && !crear.data?.error) || actualizar.isSuccess
  const guardando = crear.isPending || actualizar.isPending
  const envio = useRef(false)
  const cierreTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // onCreated may re-key this dialog in the parent; defer it until close so the
  // success toast and the auto-close timer survive the first registration.
  const creadoPara = useRef<string | null>(null)
  useEffect(() => () => { if (cierreTimer.current) clearTimeout(cierreTimer.current) }, [open])

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setFocus,
    control,
    formState: { errors },
  } = useForm<CrearClienteForm, unknown, CrearClienteInput>({
    resolver: zodResolver(crearClienteSchema),
    // El foco va al primer error en el orden visual (RHF enfocaría los checkboxes de días antes).
    shouldFocusError: false,
    defaultValues: valoresIniciales(cliente, esAdmin ? vendedorId ?? '' : perfil?.id ?? ''),
  })

  useEffect(() => {
    if (open) {
      envio.current = false
      creadoPara.current = null
      resetCreacion()
      reset(valoresIniciales(cliente, esAdmin ? vendedorId ?? '' : perfil?.id ?? ''))
    }
  }, [open, reset, resetCreacion, perfil, esAdmin, vendedorId, cliente])

  const vendedorElegido = useWatch({ control, name: 'vendedor_id' })
  const latitud = useWatch({ control, name: 'latitud' })
  const longitud = useWatch({ control, name: 'longitud' })
  const seleccionValida = editando || !esAdmin || (!!sucursalId && !!vendedores.data?.some((v) => v.id === vendedorElegido))
  // El vendedor registra en terreno: la ubicación es obligatoria para él al crear.
  const faltaUbicacion = !editando && !esAdmin && latitud == null

  if (!open) return null

  function cerrarDialogo() {
    const vendedorCreado = creadoPara.current
    creadoPara.current = null
    setUbicacionError('')
    onClose()
    if (vendedorCreado !== null) onCreated?.(vendedorCreado)
  }

  function usarUbicacion() {
    if (!navigator.geolocation) { setUbicacionError('Este equipo no permite obtener la ubicación.'); return }
    setBuscandoUbicacion(true)
    setUbicacionError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscandoUbicacion(false)
        setValue('latitud', Number(pos.coords.latitude.toFixed(6)))
        setValue('longitud', Number(pos.coords.longitude.toFixed(6)))
      },
      () => { setBuscandoUbicacion(false); setUbicacionError('No se pudo obtener la ubicación. Revisa el permiso de ubicación e inténtalo de nuevo.') },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  function onSubmit(values: CrearClienteInput) {
    if (faltaUbicacion) { setUbicacionError('Registra la ubicación del local con "Usar mi ubicación".'); return }
    if (!seleccionValida || envio.current) return
    envio.current = true
    if (cliente) {
      const { vendedor_id: _vendedor, ...datos } = values
      void _vendedor
      actualizar.mutate({ id: cliente.id, datos: { ...datos, telefono: datos.telefono, numero_local: datos.numero_local || null } }, {
        onSuccess: () => { mostrar('Ficha actualizada.', 'exito'); cierreTimer.current = setTimeout(cerrarDialogo, 1200) },
        onError: (err) => { envio.current = false; mostrar(err.message, 'error') },
      })
      return
    }
    crear.mutate(values, {
      onSuccess: (res) => {
        if (res.error) {
          envio.current = false
          mostrar(res.error, 'error')
          return
        }
        creadoPara.current = values.vendedor_id
        mostrar('Cliente registrado.', 'exito')
        cierreTimer.current = setTimeout(cerrarDialogo, 1500)
      },
      onError: (err) => {
        envio.current = false
        mostrar(mensajeErrorSupabase(err), 'error')
      },
    })
  }

  return (
    <Dialog open={open} onClose={cerrarDialogo} title={editando ? `Ficha de ${cliente?.nombre}` : 'Nuevo cliente'}>
      <form
        onSubmit={(event) => void handleSubmit(onSubmit, (errs) => {
          const primero = ORDEN_CAMPOS.find((campo) => errs[campo])
          if (primero) setFocus(primero)
        })(event)}
        className="space-y-4"
        noValidate
      >
        {!editando && esAdmin && sucursalExterna === undefined && <SucursalSelector value={sucursalId} onChange={(id) => { setSucursalLocal(id); setValue('vendedor_id', '') }} disabled={crear.isPending} />}
        {!editando && esAdmin && !sucursalId && <p className="text-sm text-slate-600">Selecciona una sucursal y un vendedor para registrar el cliente.</p>}
        {!editando && esAdmin && <>
          <CampoFormulario etiqueta="Vendedor responsable" error={errors.vendedor_id?.message}>
            {atributos => <select {...atributos} disabled={!sucursalId || vendedores.isLoading || !!vendedores.error || crear.isPending} {...register('vendedor_id')}>
              <option value="">Selecciona un vendedor...</option>
              {vendedores.data?.map(v => <option key={v.id} value={v.id}>{v.nombres} {v.apellidos}</option>)}
            </select>}
          </CampoFormulario>
          {vendedores.isLoading && <EstadoVista variante="cargando" mensaje="Cargando vendedores..." />}
          {sucursalId && vendedores.isSuccess && vendedores.data.length === 0 && <EstadoVista variante="vacio" mensaje="No hay vendedores activos en esta sucursal." />}
          {vendedores.error && <EstadoVista variante="error" mensaje="No fue posible cargar los vendedores. Inténtalo de nuevo." onReintentar={() => void vendedores.refetch()} />}
        </>}
        <CampoFormulario etiqueta="Nombre" error={errors.nombre?.message}>
          {atributos => <input {...atributos} type="text" autoCapitalize="words" maxLength={120} placeholder="Nombre o razón comercial" {...register('nombre')} />}
        </CampoFormulario>
        <CampoFormulario etiqueta="Dirección" error={errors.direccion?.message}>
          {atributos => <input {...atributos} type="text" maxLength={200} placeholder="Calle, número, comuna" {...register('direccion')} />}
        </CampoFormulario>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoFormulario etiqueta="Teléfono" error={errors.telefono?.message}>
            {atributos => <input {...atributos} type="tel" inputMode="tel" autoComplete="tel" maxLength={30} {...register('telefono')} />}
          </CampoFormulario>
          <CampoFormulario etiqueta="Nº de local" error={errors.numero_local?.message}>
            {atributos => <input {...atributos} type="text" maxLength={50} placeholder="Opcional" {...register('numero_local')} />}
          </CampoFormulario>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoFormulario etiqueta="RUT" error={errors.rut?.message}>
            {atributos => <input {...atributos} type="text" maxLength={12} placeholder="12.345.678-5" {...register('rut')} />}
          </CampoFormulario>
          <CampoFormulario etiqueta="Bidones de la empresa en el cliente" error={errors.bidones_en_cliente?.message}>
            {atributos => <input {...atributos} type="number" inputMode="numeric" min={0} max={10000} {...register('bidones_en_cliente')} />}
          </CampoFormulario>
          <CampoFormulario etiqueta="Nombre del local" error={errors.nombre_local?.message}>
            {atributos => <input {...atributos} type="text" maxLength={120} {...register('nombre_local')} />}
          </CampoFormulario>
          <CampoFormulario etiqueta="Nombre del dueño" error={errors.nombre_dueno?.message}>
            {atributos => <input {...atributos} type="text" autoCapitalize="words" maxLength={120} {...register('nombre_dueno')} />}
          </CampoFormulario>
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Días de visita</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {DIAS_VISITA.map((d) => (
              <label key={d} className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm">
                <input type="checkbox" value={d} {...register('dias_visita')} />{DIA_ETIQUETA[d]}
              </label>
            ))}
          </div>
          {errors.dias_visita?.message && <p role="alert" className="mt-1 text-sm text-red-700">{errors.dias_visita.message}</p>}
        </fieldset>
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Ubicación en el mapa</p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={btnSecondary} onClick={usarUbicacion} disabled={buscandoUbicacion}>
              {buscandoUbicacion ? 'Buscando ubicación...' : latitud != null ? 'Actualizar con mi ubicación' : 'Usar mi ubicación'}
            </button>
            {latitud != null && longitud != null && (
              <a className="text-sm font-medium text-brand-700 underline" target="_blank" rel="noreferrer"
                href={`https://www.openstreetmap.org/?mlat=${latitud}&mlon=${longitud}#map=18/${latitud}/${longitud}`}>
                Ver en el mapa ({latitud}, {longitud})
              </a>
            )}
          </div>
          {ubicacionError && <p role="alert" className="text-sm text-red-700">{ubicacionError}</p>}
          {faltaUbicacion && !ubicacionError && <p className="text-sm text-slate-600">Registra la ubicación estando en el local del cliente.</p>}
        </div>
        <CampoFormulario etiqueta="Tipo de cliente" error={errors.tipo?.message}>
          {atributos => <select {...atributos} {...register('tipo')}>{TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>}
        </CampoFormulario>

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={cerrarDialogo}>
            Cancelar
          </button>
          <button type="submit" className={btnPrimary} disabled={registrado || guardando || !seleccionValida || (!editando && esAdmin && !!vendedores.error)}>
            {guardando ? 'Guardando...' : editando ? 'Guardar ficha' : 'Guardar cliente'}
          </button>
        </div>
      </form>
      <Toast toast={toast} onClose={cerrar} />
    </Dialog>
  )
}
