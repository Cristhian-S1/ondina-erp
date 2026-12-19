import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { domains } from '../domains'
import { btnPrimary } from '../lib/ui'
import type { Role } from '../types'
import type { NavItem } from '../types/module'

// Accesos que el inicio ya muestra de otra forma (el vendedor ve su carga en ResumenCarga, con «Ver todo»).
const YA_EN_INICIO: Partial<Record<Role, string[]>> = {
  vendedor: ['/carga'],
}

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

// Acceso compacto: en celular, dos por fila con ícono y nombre; la descripción aparece desde sm.
function Acceso({ item }: { item: NavItem }) {
  return (
    <li>
      <Link
        to={item.path}
        className="flex h-full min-h-20 flex-col justify-center gap-2 rounded-xl border border-linea bg-white px-4 py-3 shadow-card transition-colors hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 sm:min-h-16 sm:flex-row sm:items-center sm:justify-start sm:gap-3"
      >
        <item.icon aria-hidden="true" className="h-6 w-6 shrink-0 text-brand-600 sm:h-5 sm:w-5" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
          {item.descripcion && <span className="hidden text-sm text-slate-600 sm:block">{item.descripcion}</span>}
        </span>
      </Link>
    </li>
  )
}

export default function Dashboard() {
  const { perfil } = useAuth()

  if (!perfil) return null

  const grupos = domains
    .map((module) => ({ titulo: module.titulo, items: module.nav.filter((item) => item.roles.includes(perfil.rol) && !item.proximamente) }))
    .filter((grupo) => grupo.items.length > 0)
  const principal = grupos.flatMap((grupo) => grupo.items).find((item) => item.path === PRINCIPAL[perfil.rol])
  const PrincipalIcon = principal?.icon

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Inicio</h1>
        <p className="mt-1 text-sm text-slate-600">{perfil.nombres} {perfil.apellidos}, {rolEtiqueta[perfil.rol].toLowerCase()}</p>
      </div>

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
          <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {grupo.items.filter((item) => item !== principal && !YA_EN_INICIO[perfil.rol]?.includes(item.path)).map((item) => <Acceso key={item.path} item={item} />)}
          </ul>
        </section>
      ))}

    </div>
  )
}
