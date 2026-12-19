import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { obtenerSucursales } from '../lib/catalog'
import { btnSecondary, inputCls, labelCls } from '../lib/ui'

interface Props {
  value: string
  onChange: (sucursalId: string) => void
  disabled?: boolean
}

// Ondina opera con una sola sucursal activa: se elige sola y no se muestra. El selector reaparece si se activa otra.
export default function SucursalSelector({ value, onChange, disabled = false }: Props) {
  const sucursales = useQuery({ queryKey: ['sucursales'], queryFn: obtenerSucursales })
  const unica = sucursales.data?.length === 1 ? sucursales.data[0].id : null
  useEffect(() => {
    if (unica && value !== unica) onChange(unica)
  }, [unica, value, onChange])

  if (unica) return null
  return <div className="space-y-2">
    {(sucursales.data?.length ?? 0) > 1 && <label className={labelCls}>Sucursal
      <select className={inputCls} value={value} disabled={disabled}
        onChange={(event) => onChange(event.target.value)}>
        <option value="">Selecciona una sucursal...</option>
        {sucursales.data?.map((sucursal) => <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>)}
      </select>
    </label>}
    {sucursales.isLoading && <p role="status" className="text-sm text-slate-600">Cargando...</p>}
    {sucursales.error ? <div role="alert" className="text-sm text-red-700">
      No fue posible cargar los datos de la empresa. Inténtalo de nuevo.
      <button type="button" className={btnSecondary} onClick={() => void sucursales.refetch()}>Reintentar</button>
    </div> : sucursales.isSuccess && sucursales.data.length === 0 && <p className="text-sm text-slate-600">No hay una sucursal activa configurada.</p>}
  </div>
}
