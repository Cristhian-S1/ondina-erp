import { fireEvent, screen, within } from '@testing-library/react'

// #141: completa los campos obligatorios nuevos de la ficha del cliente.
export function completarFichaCliente(dialogo?: HTMLElement) {
  const q = dialogo ? within(dialogo) : screen
  fireEvent.change(q.getByLabelText('Teléfono'), { target: { value: '+56 9 1234 5678' } })
  fireEvent.change(q.getByLabelText('RUT'), { target: { value: '12.345.678-5' } })
  fireEvent.change(q.getByLabelText('Nombre del local'), { target: { value: 'Almacén' } })
  fireEvent.change(q.getByLabelText('Nombre del dueño'), { target: { value: 'Rosa Díaz' } })
  fireEvent.click(q.getByRole('checkbox', { name: 'Lun' }))
}
