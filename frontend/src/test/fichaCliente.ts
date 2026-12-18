import { fireEvent, screen, within } from '@testing-library/react'

// #141: completa los campos obligatorios nuevos de la ficha del cliente y, si el formulario pide
// ubicación, simula el GPS del equipo.
export function completarFichaCliente(dialogo?: HTMLElement) {
  const q = dialogo ? within(dialogo) : screen
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: -18.4783, longitude: -70.3126 } } as GeolocationPosition) },
  })
  fireEvent.change(q.getByLabelText('Teléfono'), { target: { value: '+56 9 1234 5678' } })
  fireEvent.change(q.getByLabelText('RUT'), { target: { value: '12.345.678-5' } })
  fireEvent.change(q.getByLabelText('Nombre del local'), { target: { value: 'Almacén' } })
  fireEvent.change(q.getByLabelText('Nombre del dueño'), { target: { value: 'Rosa Díaz' } })
  fireEvent.click(q.getByRole('checkbox', { name: 'Lun' }))
  const ubicacion = q.queryByRole('button', { name: 'Usar mi ubicación' })
  if (ubicacion) fireEvent.click(ubicacion)
}
