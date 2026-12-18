import { lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { domains } from '../domains'
import { obtenerSucursalDashboard } from '../lib/dashboard'
import { btnPrimary } from '../lib/ui'
import type { Role } from '../types'
import type { NavItem } from '../types/module'

const ResumenCarga = lazy(() => import('../domains/ventas/components/ResumenCarga'))

const rolEtiqueta: Record<Role, string> = {
  vendedor: 'Vendedor',
  bodega: 'Bodega',
  produccion: 'Producción',
  administrador: 'Administrador',
  dueno: 'Dueño (solo lectura)',
}

// La tarea diaria de cada rol va primero, como botón; el resto queda en la lista.
const PRINCIPAL: Partial<Record<Role, string>> = {
  vendedor: '/ventas/registrar',
  bodega: '/despachos',
  produccion: '/produccion/registrar',
}

function Acceso({ item }: { item: NavItem }) {
  return (
    <li>
      <Link
        to={item.path}
        className="flex min-h-16 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <item.icon className="h-5 w-5 shrink-0 text-brand-700" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
          {item.descripcion && <span className="block text-xs text-slate-600">{item.descripcion}</span>}
        </span>
      </Link>
    </li>
  )
}

export default function Dashboard() {
  const { perfil } = useAuth()
  const { data: sucursal, isPending, isError, refetch } = useQuery({
    queryKey: ['dashboard-sucursal', perfil?.id, perfil?.sucursal_id],
    queryFn: () => obtenerSucursalDashboard(perfil!.sucursal_id!),
    enabled: !!perfil?.sucursal_id,
  })

  if (!perfil) return null

  const sucursalTexto = !perfil.sucursal_id ? 'Todas las sucursales' : isError ? 'Sucursal no disponible' : isPending ? 'Cargando sucursal...' : sucursal?.nombre ?? 'Sucursal no disponible'
  const grupos = domains
    .map((module) => ({ titulo: module.titulo, items: module.nav.filter((item) => item.roles.includes(perfil.rol) && !item.proximamente) }))
    .filter((grupo) => grupo.items.length > 0)
  const principal = grupos.flatMap((grupo) => grupo.items).find((item) => item.path === PRINCIPAL[perfil.rol])
  const PrincipalIcon = principal?.icon

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Inicio</h1>
        <p className="mt-1 text-sm text-slate-600">{rolEtiqueta[perfil.rol]} en {sucursalTexto}</p>
      </div>

      {isError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
        <p>No fue posible cargar la sucursal. Inténtalo de nuevo.</p>
        <button type="button" onClick={() => void refetch()} className="mt-2 min-h-11 min-w-11 rounded-lg border border-red-200 px-4">Reintentar</button>
      </div>}

      {principal && PrincipalIcon && (
        <Link to={principal.path} className={`${btnPrimary} min-h-14 w-full text-base sm:w-auto sm:px-6`}>
          <PrincipalIcon className="h-5 w-5" />
          {principal.label}
        </Link>
      )}

      {perfil.rol === 'vendedor' && <Suspense fallback={null}><ResumenCarga /></Suspense>}

      {grupos.map((grupo) => (
        <section key={grupo.titulo} aria-label={grupos.length > 1 ? grupo.titulo : 'Accesos'}>
          {grupos.length > 1 && <h2 className="mb-3 text-base font-semibold text-slate-900">{grupo.titulo}</h2>}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {grupo.items.filter((item) => item !== principal).map((item) => <Acceso key={item.path} item={item} />)}
          </ul>
        </section>
      ))}

      <section aria-labelledby="tu-cuenta" className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
        <h2 id="tu-cuenta" className="text-base font-semibold text-slate-900">Tu cuenta</h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-600">Nombre</dt>
            <dd className="font-medium text-slate-900">{perfil.nombres} {perfil.apellidos}</dd>
          </div>
          <div>
            <dt className="text-slate-600">RUT</dt>
            <dd className="font-medium text-slate-900">{perfil.rut ?? 'Sin RUT'}</dd>
          </div>
          <div>
            <dt className="text-slate-600">Teléfono</dt>
            <dd className="font-medium text-slate-900">{perfil.telefono ?? 'Sin teléfono'}</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
