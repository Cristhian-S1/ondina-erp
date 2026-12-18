import { lazy, Suspense } from 'react'
import type { Role } from '../../types'
import type { DomainModule } from '../../types/module'
import EstadoVista from '../../components/EstadoVista'
import { BarChartIcon, BellIcon, MapPinIcon, SettingsIcon, ShieldIcon, UsersIcon } from '../../components/icons'

const allowedRoles: Role[] = ['administrador']
// #146: el dueño solo consulta; las RPC y RLS rechazan cualquier escritura suya.
const lecturaRoles: Role[] = ['administrador', 'dueno']

const pages = {
  Reportes: lazy(() => import('./pages/Reportes')),
  SeguimientoClientes: lazy(() => import('./pages/SeguimientoClientes')),
  Ubicaciones: lazy(() => import('./pages/Ubicaciones')),
  Administracion: lazy(() => import('./pages/Administracion')),
  Usuarios: lazy(() => import('./pages/Usuarios')),
  Auditoria: lazy(() => import('./pages/Auditoria')),
}

const administracionModule: DomainModule = {
  name: 'administracion',
  nav: [
    { path: '/reportes', label: 'Reportes', icon: BarChartIcon, roles: lecturaRoles },
    { path: '/seguimiento-clientes', label: 'Clientes y alertas', icon: BellIcon, roles: lecturaRoles },
    { path: '/ubicaciones', label: 'Geolocalización', icon: MapPinIcon, roles: allowedRoles },
    { path: '/usuarios', label: 'Usuarios', icon: UsersIcon, roles: allowedRoles },
    { path: '/administracion', label: 'Administración', icon: SettingsIcon, roles: allowedRoles },
    { path: '/auditoria', label: 'Auditoría', icon: ShieldIcon, roles: allowedRoles },
  ],
  routes: [
    { path: '/reportes', roles: lecturaRoles, element: <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando página..." />}><pages.Reportes /></Suspense> },
    { path: '/seguimiento-clientes', roles: lecturaRoles, element: <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando página..." />}><pages.SeguimientoClientes /></Suspense> },
    { path: '/ubicaciones', roles: allowedRoles, element: <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando página..." />}><pages.Ubicaciones /></Suspense> },
    { path: '/usuarios', roles: allowedRoles, element: <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando página..." />}><pages.Usuarios /></Suspense> },
    { path: '/administracion', roles: allowedRoles, element: <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando página..." />}><pages.Administracion /></Suspense> },
    { path: '/auditoria', roles: allowedRoles, element: <Suspense fallback={<EstadoVista variante="cargando" mensaje="Cargando página..." />}><pages.Auditoria /></Suspense> },
  ],
}

export default administracionModule
