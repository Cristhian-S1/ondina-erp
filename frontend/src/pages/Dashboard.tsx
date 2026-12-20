import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { domains } from '../domains'
import { btnPrimary } from '../lib/ui'
import { ChevronDownIcon } from '../components/icons'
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
  administrador: '/ventas/dia',
}

// Ley de Hick: con muchas pantallas, el inicio muestra solo las de uso diario; el resto queda plegado.
const FRECUENTES: Partial<Record<Role, string[]>> = {
  administrador: ['/reportes', '/stock', '/seguimiento-clientes', '/usuarios'],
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
  const todos = grupos.flatMap((grupo) => grupo.items)
  const frecuentes = (FRECUENTES[perfil.rol] ?? []).map((path) => todos.find((item) => item.path === path)).filter((item): item is NavItem => !!item)
  const mostrado = (item: NavItem) => item === principal || frecuentes.includes(item) || !!YA_EN_INICIO[perfil.rol]?.includes(item.path)
  const secciones = grupos.map((grupo) => ({ ...grupo, items: grupo.items.filter((item) => !mostrado(item)) }))
    .filter((grupo) => grupo.items.length > 0)
    .map((grupo, _, lista) => (
      <section key={grupo.titulo} aria-label={lista.length > 1 ? grupo.titulo : 'Accesos'}>
        {lista.length > 1 && <h2 className="mb-3 text-base font-semibold text-slate-900">{grupo.titulo}</h2>}
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {grupo.items.map((item) => <Acceso key={item.path} item={item} />)}
        </ul>
      </section>
    ))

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

      {frecuentes.length > 0 && (
        <section aria-label="Accesos frecuentes">
          <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {frecuentes.map((item) => <Acceso key={item.path} item={item} />)}
          </ul>
        </section>
      )}

      {frecuentes.length > 0 ? (
        <details className="group rounded-2xl border border-linea bg-white shadow-card">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-3 text-base font-semibold text-slate-900 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 [&::-webkit-details-marker]:hidden">
            Todas las secciones
            <ChevronDownIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="space-y-5 border-t border-slate-200 px-4 py-4 sm:px-5">{secciones}</div>
        </details>
      ) : secciones}
    </div>
  )
}
