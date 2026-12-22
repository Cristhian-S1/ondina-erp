import Paginacion from '../../../components/Paginacion'
import { z } from 'zod'
import CampoFormulario from '../../../components/CampoFormulario'
import EstadoVista from '../../../components/EstadoVista'
import InputNumerico from '../../../components/InputNumerico'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useGastosHoy } from '../hooks/useGastosHoy'
import { useCrearGasto } from '../hooks/useCrearGasto'
import { crearGastoSchema, tipoGastoEnum } from '../schemas'
import { Toast } from '../../../components/Toast'
import { useToast } from '../../../components/toast-utils'
import { btnPrimary, btnSecondary, cardCls, errorTextCls } from '../../../lib/ui'
import { fmtFechaHora, formatMiles } from '../../../lib/format'
import { mensajeErrorSupabase } from '../../../lib/errors'
import { useEffect, useRef, useState } from 'react'
import Dialog from '../../../components/Dialog'
import { obtenerUrlComprobante } from '../api'
import { compartirComprobante, prepararComprobante, textoGasto } from '../comprobante'

const TIPOS: { value: 'combustible' | 'averia' | 'otra'; label: string }[] = [
  { value: 'combustible', label: 'Combustible' },
  { value: 'averia', label: 'Avería' },
  { value: 'otra', label: 'Otra' },
]

function fmtMonto(n: number) {
  return `$ ${formatMiles(n)}`
}

const formularioGastoSchema = crearGastoSchema.extend({
  tipo: z.enum(['', 'combustible', 'averia', 'otra'])
    .refine(tipo => tipo !== '', 'Selecciona el tipo de gasto').pipe(tipoGastoEnum),
})
type FormularioGasto = z.input<typeof formularioGastoSchema>
type GastoValidado = z.output<typeof formularioGastoSchema>

export default function Gastos() {
  const consulta = useGastosHoy()
  const { data, isLoading, error, refetch } = consulta
  const crear = useCrearGasto()
  const { toast, mostrar, cerrar } = useToast()
  const inputFoto = useRef<HTMLInputElement>(null)
  const [foto, setFoto] = useState<{ archivo: File; url: string } | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [faltaFoto, setFaltaFoto] = useState(false)
  const [ultimo, setUltimo] = useState<{ foto: File; texto: string } | null>(null)
  const [verFoto, setVerFoto] = useState<string | null>(null)

  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url) }, [foto])

  async function elegirFoto(archivo: File | undefined) {
    if (!archivo) return
    setProcesando(true)
    try {
      const preparada = await prepararComprobante(archivo)
      setFoto({ archivo: preparada, url: URL.createObjectURL(preparada) })
      setFaltaFoto(false)
    } catch (err: unknown) {
      mostrar(err instanceof Error ? err.message : 'No se pudo procesar la foto.', 'error')
    } finally {
      setProcesando(false)
      if (inputFoto.current) inputFoto.current.value = ''
    }
  }

  async function compartir() {
    if (!ultimo) return
    try {
      const resultado = await compartirComprobante(ultimo.foto, ultimo.texto)
      if (resultado === 'whatsapp') mostrar('Tu navegador no permite compartir la foto: se abrió WhatsApp solo con el resumen.', 'exito')
    } catch (err: unknown) {
      mostrar(err instanceof Error ? err.message : 'No se pudo compartir.', 'error')
    }
  }

  async function abrirFoto(ruta: string) {
    try {
      setVerFoto(await obtenerUrlComprobante(ruta))
    } catch (err: unknown) {
      mostrar(err instanceof Error ? err.message : 'No fue posible abrir la foto.', 'error')
    }
  }

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<FormularioGasto, unknown, GastoValidado>({
    resolver: zodResolver(formularioGastoSchema),
    defaultValues: { tipo: '', monto: undefined, motivo: '' },
  })

  function onSubmit(values: GastoValidado) {
    // Every expense needs its receipt photo; the database rejects one without it too.
    if (!foto) {
      setFaltaFoto(true)
      return
    }
    const archivo = foto.archivo
    crear.mutate({ ...values, foto: archivo }, {
      onSuccess: (res) => {
        if (res.error) {
          mostrar(res.error, 'error')
          return
        }
        setUltimo({ foto: archivo, texto: textoGasto(values, fmtFechaHora(new Date().toISOString())) })
        setFoto(null)
        reset({ tipo: '', monto: undefined, motivo: '' })
        mostrar('Gasto registrado.', 'exito')
      },
      onError: (err) => {
        mostrar(mensajeErrorSupabase(err), 'error')
      },
    })
  }

  const totalHoy = consulta.totalHoy

  return (
    <div className="space-y-6">
      <Toast toast={toast} onClose={cerrar} />
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Gastos extras</h1>
        <p className="mt-1 text-sm text-slate-600">
          Registra gastos de ruta del día y adjunta la foto de la boleta o vale como respaldo.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className={`${cardCls} space-y-4 p-5`}
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <CampoFormulario etiqueta="Tipo" error={errors.tipo?.message}>
            {atributos => <select {...atributos} {...register('tipo')}><option value="">Selecciona un tipo...</option>{TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>}
          </CampoFormulario>
          <CampoFormulario etiqueta="Monto (CLP)" error={errors.monto?.message}>
            {atributos => <Controller control={control} name="monto" render={({ field }) => <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute top-[calc(50%+0.125rem)] left-3 -translate-y-1/2 text-sm text-slate-600">$</span>
              <InputNumerico {...atributos} {...field} className={`${atributos.className} pl-7`} value={field.value === undefined ? undefined : Number(field.value)} onChange={field.onChange} conFlechas={false} /></div>} />}
          </CampoFormulario>
          <CampoFormulario etiqueta="Motivo" error={errors.motivo?.message}>
            {atributos => <input {...atributos} type="text" maxLength={300} placeholder="Descripción breve" {...register('motivo')} />}
          </CampoFormulario>
        </div>

        <div className="space-y-2">
          <label htmlFor="foto-comprobante" className="block text-sm font-medium text-slate-700">Foto del comprobante</label>
          {/* El selector nativo muestra «Choose File» según el idioma del navegador: se oculta y lo abre un botón propio. */}
          <div className="flex flex-wrap items-center gap-3">
            <input id="foto-comprobante" ref={inputFoto} type="file" accept="image/*" capture="environment" disabled={procesando || crear.isPending}
              aria-required="true" aria-invalid={faltaFoto} aria-describedby={faltaFoto ? 'foto-comprobante-error' : undefined}
              className="peer sr-only"
              onChange={(event) => void elegirFoto(event.target.files?.[0])} />
            <label htmlFor="foto-comprobante" aria-hidden="true"
              className={`${btnSecondary} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600 peer-disabled:cursor-not-allowed peer-disabled:opacity-50`}>
              {foto ? 'Cambiar foto' : 'Tomar o elegir foto'}
            </label>
            {!foto && <span className="text-sm text-slate-600">Sin foto adjunta</span>}
          </div>
          {faltaFoto && <p id="foto-comprobante-error" role="alert" className={errorTextCls}>Adjunta la foto de la boleta o vale para registrar el gasto.</p>}
          {procesando && <p role="status" className="text-xs text-slate-600">Procesando foto...</p>}
          {foto && <div className="flex items-center gap-3">
            <img src={foto.url} alt="Vista previa del comprobante" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
            <button type="button" className={btnSecondary} onClick={() => setFoto(null)}>Quitar foto</button>
          </div>}
        </div>

        <div className="flex flex-wrap justify-end">
          <button type="submit" className={btnPrimary} disabled={crear.isPending || procesando}>
            {crear.isPending ? 'Registrando...' : 'Registrar gasto'}
          </button>
        </div>
      </form>

      {ultimo && (
        <section className={`${cardCls} space-y-3 p-5`} aria-labelledby="compartir-gasto">
          <h2 id="compartir-gasto" className="text-base font-semibold text-slate-900">Gasto registrado</h2>
          <p className="text-sm text-slate-600">
            Puedes enviar la foto a administración. WhatsApp te pedirá elegir el chat y confirmar el envío; el respaldo oficial queda guardado en Ondina.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} onClick={() => void compartir()}>Enviar por WhatsApp</button>
            <button type="button" className={btnSecondary} onClick={() => setUltimo(null)}>Listo</button>
          </div>
        </section>
      )}

      <Dialog open={!!verFoto} onClose={() => setVerFoto(null)} title="Comprobante del gasto" description="El enlace de la foto vence en 2 minutos.">
        {verFoto && <img src={verFoto} alt="Comprobante del gasto" className="max-h-[70vh] w-full rounded-lg object-contain" />}
      </Dialog>

      <section className={cardCls}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Gastos de hoy</h2>
          <span className="text-sm font-semibold text-slate-700">
            {error || isLoading || consulta.errorTotal || consulta.cargandoTotal || totalHoy === undefined ? 'Total aprobado: —' : `Total aprobado: ${fmtMonto(totalHoy)}`}
          </span>
        </div>
        {consulta.errorTotal && !error && <EstadoVista variante="error" mensaje="No fue posible cargar el total de gastos. Inténtalo de nuevo." onReintentar={() => void refetch()} />}
        {isLoading ? (
          <EstadoVista variante="cargando" mensaje="Cargando gastos..." />
        ) : error ? (
          <EstadoVista variante="error" mensaje="No fue posible cargar los gastos de hoy. Inténtalo de nuevo." onReintentar={() => void refetch()} />
        ) : !data || data.length === 0 ? (
          <EstadoVista variante="vacio" mensaje="No has registrado gastos hoy." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {g.motivo}
                    {g.anulado ? (
                      <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">
                        Anulado
                      </span>
                    ) : g.estado === 'pendiente' ? (
                      <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Esperando aprobación</span>
                    ) : g.estado === 'rechazado' ? (
                      <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">Rechazado</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-600">
                    {TIPOS.find((t) => t.value === g.tipo)?.label ?? g.tipo}, {fmtFechaHora(g.creado_en)}
                  </p>
                  {g.estado === 'rechazado' && g.motivo_revision && <p className="text-xs text-red-700">Motivo: {g.motivo_revision}</p>}
                </div>
                <span className="flex items-center gap-3">
                  {g.comprobante_url && <button type="button" className="text-sm font-semibold text-brand-800 underline" onClick={() => void abrirFoto(g.comprobante_url ?? '')}>Ver foto</button>}
                  <span className="text-sm font-semibold text-slate-900">{fmtMonto(g.monto)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <Paginacion pagina={consulta.pagina} total={consulta.totalRegistros} onCambiar={consulta.setPagina} cargando={consulta.isFetching || crear.isPending} etiqueta="Paginación de gastos" />
      </section>
    </div>
  )
}
