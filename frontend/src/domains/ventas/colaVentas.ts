import type { RegistrarVentaArgs } from './types'

// #145: ventas registradas sin señal. Se guardan en este teléfono (localStorage, por usuario) con su
// clave de idempotencia y se reenvían solas; `registrar_venta` no duplica una clave ya aplicada.
// Sobreviven al cierre de sesión solo si el vendedor no las descarta al salir (#172), y caducan a los
// DIAS_VENCIMIENTO días para no dejar ventas de otros días en un teléfono que puede ser compartido.
export interface VentaPendiente {
  clave: string
  args: RegistrarVentaArgs
  creadaEn: string
  error?: string
}

const EVENTO = 'ondina:cola-ventas'
const llave = (perfilId: string) => `ondina:cola-ventas:${perfilId}`
export const llaveVencidas = (perfilId: string) => `ondina:cola-ventas-vencidas:${perfilId}`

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

export const DIAS_VENCIMIENTO = 7

// Quita las ventas más antiguas que DIAS_VENCIMIENTO, suma cuántas quitó al aviso pendiente y lo devuelve.
export function purgarVencidas(perfilId: string, ahora = Date.now()): number {
  const limite = ahora - DIAS_VENCIMIENTO * 86_400_000
  const cola = leerCola(perfilId)
  // Una fecha ilegible cuenta como vencida: no se puede saber de cuándo es la venta.
  const vigentes = cola.filter((v) => Date.parse(v.creadaEn) >= limite)
  const quitadas = cola.length - vigentes.length
  if (quitadas) {
    localStorage.setItem(llaveVencidas(perfilId), String(leerVencidas(perfilId) + quitadas))
    escribir(perfilId, vigentes)
  }
  return quitadas
}

export function leerVencidas(perfilId: string): number {
  const n = Number(localStorage.getItem(llaveVencidas(perfilId)))
  return Number.isInteger(n) && n > 0 ? n : 0
}

export function olvidarVencidas(perfilId: string) {
  localStorage.removeItem(llaveVencidas(perfilId))
  window.dispatchEvent(new Event(EVENTO))
}

export function descartarCola(perfilId: string) {
  localStorage.removeItem(llaveVencidas(perfilId))
  escribir(perfilId, [])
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
