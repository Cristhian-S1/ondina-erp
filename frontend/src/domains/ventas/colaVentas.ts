import type { RegistrarVentaArgs } from './types'

// #145: ventas registradas sin señal. Se guardan en este teléfono (localStorage, por usuario) con su
// clave de idempotencia y se reenvían solas; `registrar_venta` no duplica una clave ya aplicada.
// No se borran al cerrar sesión: se envían cuando ese vendedor vuelve a entrar.
export interface VentaPendiente {
  clave: string
  args: RegistrarVentaArgs
  creadaEn: string
  error?: string
}

const EVENTO = 'ondina:cola-ventas'
const llave = (perfilId: string) => `ondina:cola-ventas:${perfilId}`

export function leerCola(perfilId: string): VentaPendiente[] {
  try {
    const crudo = localStorage.getItem(llave(perfilId))
    const datos: unknown = crudo ? JSON.parse(crudo) : []
    return Array.isArray(datos) ? (datos as VentaPendiente[]) : []
  } catch {
    return []
  }
}

function escribir(perfilId: string, cola: VentaPendiente[]) {
  if (cola.length) localStorage.setItem(llave(perfilId), JSON.stringify(cola))
  else localStorage.removeItem(llave(perfilId))
  window.dispatchEvent(new Event(EVENTO))
}

export function encolarVenta(perfilId: string, venta: VentaPendiente) {
  const cola = leerCola(perfilId).filter((v) => v.clave !== venta.clave)
  escribir(perfilId, [...cola, venta])
}

export function quitarVenta(perfilId: string, clave: string) {
  escribir(perfilId, leerCola(perfilId).filter((v) => v.clave !== clave))
}

export function marcarErrorVenta(perfilId: string, clave: string, error: string) {
  escribir(perfilId, leerCola(perfilId).map((v) => (v.clave === clave ? { ...v, error } : v)))
}

export function suscribirCola(cambio: () => void) {
  window.addEventListener(EVENTO, cambio)
  window.addEventListener('storage', cambio)
  return () => {
    window.removeEventListener(EVENTO, cambio)
    window.removeEventListener('storage', cambio)
  }
}

// Sin respuesta del servidor (no un rechazo de negocio): el navegador está sin red o el fetch falló.
export function esFalloDeRed(mensaje: string | undefined): boolean {
  return (typeof navigator !== 'undefined' && navigator.onLine === false)
    || /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(mensaje ?? '')
}
