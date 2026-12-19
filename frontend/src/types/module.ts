import type { ComponentType, ReactNode } from 'react'
import type { Role } from './index'
import type { IconProps } from '../components/icons'

export interface NavItem {
  path: string
  label: string
  // Una línea que dice qué se hace en la pantalla; la muestra el inicio.
  descripcion?: string
  // Pantalla aún no construida: el menú la marca y el inicio no la ofrece.
  proximamente?: boolean
  icon: ComponentType<IconProps>
  roles: Role[]
}

export interface RouteItem {
  roles: Role[]
  path: string
  element: ReactNode
}

export interface DomainModule {
  name: string
  // Encabezado del grupo en el menú cuando el rol ve más de un dominio.
  titulo: string
  nav: NavItem[]
  routes: RouteItem[]
}
