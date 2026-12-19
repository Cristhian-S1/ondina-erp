import { useController } from 'react-hook-form'
import type { Control } from 'react-hook-form'
import type { RegistrarVentaForm, RegistrarVentaFormInput } from '../schemas'
import type { ProductoVenta } from '../types'
import { btnQuitarLinea } from '../../../lib/ui'
import { TrashIcon } from '../../../components/icons'
import { formatMiles } from '../../../lib/format'
import CampoFormulario from '../../../components/CampoFormulario'
import InputNumerico from '../../../components/InputNumerico'

export default function FilaProductoVenta({ control, index, productos, seleccionados, carga, onQuitar, puedeQuitar, precioEditable = true }: {
  control: Control<RegistrarVentaFormInput, unknown, RegistrarVentaForm>
  index: number
  productos: ProductoVenta[]
  seleccionados: string[]
  carga: Map<string, number>
  onQuitar: () => void
  puedeQuitar: boolean
  // #150: el vendedor vende a precio de lista; la base lo aplica igual aunque se envíe otro.
  precioEditable?: boolean
}) {
  const producto = useController({ control, name: `detalles.${index}.productoId` })
  const cantidad = useController({ control, name: `detalles.${index}.cantidad` })
  const precio = useController({ control, name: `detalles.${index}.precioUnitario` })
  const envases = useController({ control, name: `detalles.${index}.envasesRecibidos` })
  const productoElegido = productos.find(item => item.id === producto.field.value)
  // HU-05: casi siempre hay canje, así que los vacíos recibidos siguen a la cantidad hasta que el vendedor los corrija.
  const esRetornable = (item?: ProductoVenta) => item?.tipo_empaque?.categoria === 'retornable'
  const retornable = esRetornable(productoElegido)
  const nombre = productoElegido?.nombre ?? `producto ${index + 1}`
  const disponible = carga.get(producto.field.value)
  const excede = disponible !== undefined && Number(cantidad.field.value) > disponible
  const subtotal = (Number(cantidad.field.value) || 0) * (Number(precio.field.value) || 0)
  // Tarjeta por línea mientras el contenedor de productos mida menos de 56rem (ancho disponible, no el del
  // viewport: con el menú lateral a 1024 px la tabla sólo dispone de ~740 px); tabla desde @4xl.
  const celda = 'min-w-0 @4xl:px-3 @4xl:py-3'
  // En tabla el encabezado ya nombra la columna: la etiqueta de cada fila queda solo para lectores de pantalla.
  const etiquetaEnTabla = '@4xl:[&>div:first-child>label]:sr-only'
  // Cantidad y Precio comparten fila entre 400 y 639 px: etiquetas de exactamente dos líneas para que los inputs
  // queden a la misma altura aunque una etiqueta se envuelva. Bajo 400 px se apilan a todo el ancho (9.999.999 cabe).
  const etiquetaPareja = 'min-[400px]:max-sm:[&_label]:line-clamp-2 min-[400px]:max-sm:[&_label]:h-10'
  return <tr role="row" data-testid="linea-producto-venta" className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-3 rounded-xl border border-linea bg-white p-4 shadow-card @4xl:table-row @4xl:rounded-none @4xl:border-0 @4xl:border-b @4xl:border-slate-200 @4xl:p-0 @4xl:shadow-none">
    {/* Cabecera de la tarjeta (solo bajo @4xl): nombre y disponible. En tabla esas columnas ya existen. */}
    <td role="cell" aria-hidden="true" className="order-[-2] min-w-0 grow basis-0 self-center @4xl:hidden">
      <span className="block truncate text-base font-semibold text-slate-900">{productoElegido ? productoElegido.nombre : 'Elige un producto'}</span>
      {productoElegido && <span className={`text-sm ${excede ? 'font-semibold text-red-700' : 'text-slate-600'}`}>Disponible: {formatMiles(disponible)}</span>}
    </td>
    <td role="cell" className={`basis-full @4xl:border-0 ${etiquetaEnTabla} ${celda}`}>
      <CampoFormulario etiqueta={<>Producto{' '}<span className="sr-only">{index + 1}</span></>} error={producto.fieldState.error?.message}>
        {atributos => <select {...atributos} {...producto.field} onChange={event => {
          producto.field.onChange(event)
          const elegido = productos.find(item => item.id === event.target.value)
          if (elegido) precio.field.onChange(elegido.precio_base)
          envases.field.onChange(esRetornable(elegido) ? Number(cantidad.field.value) || 0 : 0)
        }}>
          <option value="">Selecciona...</option>
          {productos.map(item => <option key={item.id} value={item.id} disabled={!carga.get(item.id) || seleccionados.some((id, i) => i !== index && id === item.id)}>{item.nombre}{!carga.get(item.id) ? ' (sin carga)' : ''} {item.tipo_empaque ? `(${item.tipo_empaque.nombre})` : ''}{seleccionados.some((id, i) => i !== index && id === item.id) ? ' (ya seleccionado)' : ''}</option>)}
        </select>}
      </CampoFormulario>
    </td>
    <td role="cell" className={`sr-only text-sm @4xl:not-sr-only @4xl:table-cell ${celda}`}><span className="sr-only">Disponible </span><span className={excede ? 'font-semibold text-red-700' : 'text-slate-700'}>{formatMiles(disponible)}</span></td>
    <td role="cell" className={`basis-full min-[400px]:basis-[calc(60%-0.375rem)] sm:basis-[calc(50%-0.375rem)] ${etiquetaPareja} ${etiquetaEnTabla} ${celda} @4xl:min-w-44`}>
      <CampoFormulario etiqueta={<>Cantidad{' '}<span className="sr-only">de {nombre}</span></>} error={cantidad.fieldState.error?.message ?? (excede ? 'Excede tu carga' : undefined)}>
        {atributos => <InputNumerico {...atributos} {...cantidad.field} value={Number(cantidad.field.value) || 0} onChange={valor => {
          cantidad.field.onChange(valor ?? 0)
          if (retornable) envases.field.onChange(valor ?? 0)
        }} />}
      </CampoFormulario>
      {retornable && <div className="mt-3">
        <CampoFormulario etiqueta={<>Vacíos recibidos{' '}<span className="sr-only">de {nombre}</span></>} error={envases.fieldState.error?.message}>
          {atributos => <InputNumerico {...atributos} {...envases.field} value={Number(envases.field.value) || 0} onChange={valor => envases.field.onChange(valor ?? 0)} />}
        </CampoFormulario>
      </div>}
    </td>
    <td role="cell" className={`grow basis-full min-[400px]:basis-[calc(40%-0.375rem)] sm:basis-[calc(50%-0.375rem)] ${etiquetaPareja} ${etiquetaEnTabla} ${celda}`}>
      <CampoFormulario etiqueta={<>Precio unitario{' '}<span className="sr-only">de {nombre}</span></>} error={precio.fieldState.error?.message}>
        {atributos => precioEditable
          ? <InputNumerico {...atributos} {...precio.field} value={Number(precio.field.value) || 0} onChange={valor => precio.field.onChange(valor ?? 0)} conFlechas={false} />
          : <input {...atributos} type="text" readOnly value={`$ ${formatMiles(Number(precio.field.value) || 0)}`} className="mt-1 block min-h-11 w-full rounded-lg border border-linea bg-fondo px-3 text-sm text-slate-900" />}
      </CampoFormulario>
    </td>
    <td role="cell" className={`flex basis-full items-baseline justify-between border-t border-slate-200 pt-3 text-sm @4xl:table-cell @4xl:border-0 ${celda}`}><span className="text-slate-600 @4xl:sr-only">Subtotal</span><span className="text-base font-semibold text-slate-900 @4xl:text-sm">$ {formatMiles(subtotal)}</span></td>
    {/* Quitar arriba a la derecha de la tarjeta: queda lejos de los campos y no se confunde con ellos. */}
    <td role="cell" className={`order-[-1] shrink-0 self-start @4xl:order-none @4xl:text-right ${celda}`}>
      <button type="button" className={`${btnQuitarLinea} -mr-2 -mt-1 @4xl:m-0`} onClick={onQuitar} disabled={!puedeQuitar}>
        <TrashIcon className="h-4 w-4" aria-hidden="true" />Quitar<span className="sr-only"> {nombre}</span>
      </button>
    </td>
  </tr>
}
