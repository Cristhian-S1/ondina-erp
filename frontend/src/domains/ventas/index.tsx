import { lazy, Suspense } from 'react'
import { Navigate } from 'react-router-dom'
import type { Role } from '../../types'
import type { DomainModule } from '../../types/module'
import EstadoVista from '../../components/EstadoVista'
import {
  ClipboardListIcon,
  DollarIcon,
  DropletIcon,
  PercentIcon,
  ReceiptIcon,
  ShoppingCartIcon,
  TrophyIcon,
  UsersIcon,
} from '../../components/icons'

const allowedRoles: Role[] = ['vendedor', 'administrador']
const commissionRoles: Role[] = ['vendedor']
const adminRoles: Role[] = ['administrador']

const fallback = <EstadoVista variante="cargando" mensaje="Cargando página..." />

const pages = {
  Clientes: lazy(() => import('./pages/Clientes')),
  RegistrarVenta: lazy(() => import('./pages/RegistrarVenta')),
  Gastos: lazy(() => import('./pages/Gastos')),
  VentasDia: lazy(() => import('./pages/VentasDia')),
  Carga: lazy(() => import('./pages/Carga')),
  RankingVendedores: lazy(() => import('./pages/RankingVendedores')),
  MiComision: lazy(() => import('./pages/MiComision')),
  Pedidos: lazy(() => import('./pages/Pedidos')),
}

const ventasModule: DomainModule = {
  name: 'ventas', titulo: 'Ventas',
  nav: [
    {
      path: '/ventas/registrar',
      label: 'Registrar venta',
      descripcion: 'Cliente, productos y forma de pago',
      icon: ShoppingCartIcon,
      roles: allowedRoles,
    },
    {
      path: '/clientes',
      label: 'Clientes',
      descripcion: 'Cartera de clientes y alta nueva',
      icon: UsersIcon,
      roles: allowedRoles,
    },
    {
      path: '/pedidos',
      label: 'Pedidos',
      descripcion: 'Pedidos por teléfono o WhatsApp',
      icon: ClipboardListIcon,
      roles: allowedRoles,
    },
    {
      path: '/carga',
      label: 'Mi carga',
      descripcion: 'Productos asignados para vender',
      icon: DropletIcon,
      roles: allowedRoles,
    },
    {
      path: '/gastos',
      label: 'Gastos',
      descripcion: 'Gastos de ruta con foto de la boleta',
      icon: DollarIcon,
      roles: allowedRoles,
    },
    {
      path: '/ventas/dia',
      label: 'Ventas del día',
      descripcion: 'Revisar, aprobar y anular lo del día',
      icon: ReceiptIcon,
      roles: adminRoles,
    },
    {
      path: '/mi-comision',
      label: 'Mi comisión',
      descripcion: 'Comisión acumulada por tus ventas',
      icon: PercentIcon,
      roles: commissionRoles,
    },
    {
      path: '/ranking-vendedores',
      label: 'Ranking vendedores',
      descripcion: 'Ventas por vendedor',
      icon: TrophyIcon,
      roles: allowedRoles,
    },
  ],

  routes: [
    // El resumen de ventas se fusionó con el inicio; la ruta queda por enlaces guardados.
    { path: '/ventas', roles: allowedRoles, element: <Navigate to="/" replace /> },
    { path: '/ventas/registrar', roles: allowedRoles, element: <Suspense fallback={fallback}><pages.RegistrarVenta /></Suspense> },
    { path: '/clientes', roles: allowedRoles, element: <Suspense fallback={fallback}><pages.Clientes /></Suspense> },
    { path: '/pedidos', roles: allowedRoles, element: <Suspense fallback={fallback}><pages.Pedidos /></Suspense> },
    { path: '/carga', roles: allowedRoles, element: <Suspense fallback={fallback}><pages.Carga /></Suspense> },
    { path: '/gastos', roles: allowedRoles, element: <Suspense fallback={fallback}><pages.Gastos /></Suspense> },
    { path: '/ventas/dia', roles: adminRoles, element: <Suspense fallback={fallback}><pages.VentasDia /></Suspense> },
    { path: '/mi-comision', roles: commissionRoles, element: <Suspense fallback={fallback}><pages.MiComision /></Suspense> },
    { path: '/ranking-vendedores', roles: allowedRoles, element: <Suspense fallback={fallback}><pages.RankingVendedores /></Suspense> },
  ],
}

export default ventasModule
