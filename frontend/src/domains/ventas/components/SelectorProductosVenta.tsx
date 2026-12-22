import { useController, useFieldArray, useWatch } from 'react-hook-form'
import type { Control, UseFormSetValue } from 'react-hook-form'
import type { Ref } from 'react'
import type { RegistrarVentaForm, RegistrarVentaFormInput } from '../schemas'
import type { ProductoVenta } from '../types'
import { btnQuitarLinea, errorTextCls } from '../../../lib/ui'
import { TrashIcon } from '../../../components/icons'
import { formatMiles } from '../../../lib/format'
import CampoFormulario from '../../../components/CampoFormulario'
import InputNumerico from '../../../components/InputNumerico'

type ControlVenta = Control<RegistrarVentaFormInput, unknown, RegistrarVentaForm>

// HU-05: casi siempre hay canje, así que los vacíos siguen a la cantidad hasta que el vendedor los corrija.
function vaciosSegunCantidad(producto: ProductoVenta | undefined, anterior: number, vacios: number, cantidad: number) {
  if (producto?.tipo_empaque?.categoria !== 'retornable') return 0
  return vacios === anterior ? cantidad : vacios
}

export default function SelectorProductosVenta({ control, setValue, productos, carga, error, ref }: {
  control: ControlVenta
  setValue: UseFormSetValue<RegistrarVentaFormInput>
  productos: ProductoVenta[]
  carga: Map<string, number>
  error?: string
  ref?: Ref<HTMLDivElement>
}) {
  const { fields, append, remove } = useFieldArray({ control, name: 'detalles' })
  const lineas = useWatch({ control, name: 'detalles' })
  const cantidades = new Map(lineas.map(linea => [linea.productoId, Number(linea.cantidad) || 0]))
  const unidades = [...cantidades.values()].reduce((suma, cantidad) => suma + cantidad, 0)
  const conCarga = productos.filter(producto => carga.get(producto.id))

  function agregarUno(producto: ProductoVenta) {
    const index = lineas.findIndex(linea => linea.productoId === producto.id)
    if (index < 0) {
      append({ productoId: producto.id, cantidad: 1, precioUnitario: producto.precio_base, envasesRecibidos: vaciosSegunCantidad(producto, 0, 0, 1) }, { shouldFocus: false })
      return
    }
    const anterior = Number(lineas[index].cantidad) || 0
    setValue(`detalles.${index}.cantidad`, anterior + 1, { shouldDirty: true, shouldValidate: true })
    setValue(`detalles.${index}.envasesRecibidos`, vaciosSegunCantidad(producto, anterior, Number(lineas[index].envasesRecibidos) || 0, anterior + 1), { shouldDirty: true })
  }

  return <div className="space-y-4 p-4 sm:p-5">
    <div ref={ref} tabIndex={-1} role="group" aria-label="Productos de tu carga" className="grid grid-cols-2 gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600 sm:grid-cols-3 lg:grid-cols-4">
      {conCarga.map(producto => {
        const cantidad = cantidades.get(producto.id) ?? 0
        const quedan = Math.max(0, carga.get(producto.id)! - cantidad)
        return <button key={producto.id} type="button" disabled={quedan === 0} onClick={() => agregarUno(producto)}
          className={`relative min-h-24 touch-manipulation rounded-xl border-2 p-3 text-left hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-600 active:bg-brand-100 disabled:cursor-not-allowed ${cantidad > 0 ? 'border-brand-600 bg-brand-50' : 'border-linea bg-white'}`}>
          <span className="sr-only">Agregar uno:</span>{' '}
          <span className="block pr-9 font-semibold text-slate-900">{producto.nombre}</span>{' '}
          <span className="block text-sm text-slate-600">$ {formatMiles(producto.precio_base)}</span>{' '}
          <span className="block text-sm text-slate-600">Quedan {formatMiles(quedan)}</span>
          {cantidad > 0 && <span aria-hidden="true" className="absolute top-2 right-2 min-w-7 rounded-full bg-brand-600 px-2 py-0.5 text-center text-sm font-semibold text-white">{formatMiles(cantidad)}</span>}
        </button>
      })}
    </div>
    {error && <p role="alert" className={errorTextCls}>{error}</p>}
    <p aria-live="polite" className="text-sm font-medium text-slate-700">
      {unidades > 0 ? `En esta venta: ${formatMiles(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'}`
        : conCarga.length > 0 ? 'Toca un producto para agregarlo.' : 'Aquí aparecerán los productos de tu carga.'}
    </p>
    {fields.length > 0 && <ul className="divide-y divide-linea border-t border-linea">
      {fields.map((field, index) => <LineaVenta key={field.id} control={control} index={index} carga={carga}
        producto={productos.find(producto => producto.id === field.productoId)} onQuitar={() => remove(index)} />)}
    </ul>}
  </div>
}

function LineaVenta({ control, index, producto, carga, onQuitar }: {
  control: ControlVenta
  index: number
  producto: ProductoVenta | undefined
  carga: Map<string, number>
  onQuitar: () => void
}) {
  const cantidad = useController({ control, name: `detalles.${index}.cantidad` })
  const envases = useController({ control, name: `detalles.${index}.envasesRecibidos` })
  const precio = Number(useWatch({ control, name: `detalles.${index}.precioUnitario` })) || 0
  const unidades = Number(cantidad.field.value) || 0
  const vacios = Number(envases.field.value) || 0
  const nombre = producto?.nombre ?? `producto ${index + 1}`
  const disponible = producto && carga.get(producto.id)
  const excede = disponible !== undefined && unidades > disponible
  return <li data-testid="linea-producto-venta" className="space-y-2 py-3">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-semibold text-slate-900">{producto?.nombre ?? 'Producto no disponible'}</p>
        <p className="text-sm text-slate-600 tabular-nums">$ {formatMiles(precio)} c/u, subtotal $ {formatMiles(unidades * precio)}</p>
      </div>
      <button type="button" className={`${btnQuitarLinea} -mt-2 -mr-2 shrink-0`} onClick={onQuitar}>
        <TrashIcon className="h-4 w-4" aria-hidden="true" />Quitar{' '}<span className="sr-only">{nombre}</span>
      </button>
    </div>
    <div className="grid gap-3 min-[360px]:grid-cols-2 sm:max-w-md [&_input]:px-2">
      <CampoFormulario etiqueta={<>Cantidad{' '}<span className="sr-only">de {nombre}</span></>} error={cantidad.fieldState.error?.message ?? (excede ? 'Excede tu carga' : undefined)}>
        {atributos => <InputNumerico {...atributos} {...cantidad.field} value={unidades} onChange={valor => {
          cantidad.field.onChange(valor ?? 0)
          envases.field.onChange(vaciosSegunCantidad(producto, unidades, vacios, valor ?? 0))
        }} />}
      </CampoFormulario>
      {producto?.tipo_empaque?.categoria === 'retornable' && <CampoFormulario etiqueta={<>Vacíos recibidos{' '}<span className="sr-only">de {nombre}</span></>} error={envases.fieldState.error?.message}>
        {atributos => <InputNumerico {...atributos} {...envases.field} value={vacios} onChange={valor => envases.field.onChange(valor ?? 0)} />}
      </CampoFormulario>}
    </div>
  </li>
}
