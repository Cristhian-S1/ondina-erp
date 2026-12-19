import type { KeyboardEvent } from 'react'

export const labelCls = 'block text-sm font-medium text-slate-700'

// min-h-11 (44 px): objetivo táctil mínimo en tablet para controles compartidos
export const inputCls =
  'mt-1 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-500 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/30 focus:outline-none'

// Foco visible común a todos los botones: anillo de 2 px separado del borde.
// Al tocar, cada botón se hunde un 3 % durante 150 ms: confirma el toque antes de que responda el servidor.
const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2'

// Primario: una acción principal por pantalla (blanco sobre brand-600 mide 5,11:1).
export const btnPrimary =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:bg-brand-700 active:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60 ${foco}`

// Secundario: alternativa junto al primario (Cancelar, Volver a revisar).
export const btnSecondary =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-brand-600 bg-white px-4 py-2 text-sm font-semibold text-brand-700 transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:bg-brand-50 active:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60 ${foco}`

// Terciario: acción menor con aspecto de enlace (Ver todo, Limpiar filtros).
export const btnTertiary =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:bg-brand-50 active:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60 ${foco}`

// Agregar una línea a una lista repetible: ancho completo, borde punteado, al final de la lista donde se espera la siguiente.
export const btnAgregarLinea =
  `flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-300 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:border-brand-500 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60 ${foco}`

export const btnDanger =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 ${foco}`

// Acción destructiva reversible/repetida (p. ej. "Quitar" en tarjetas móviles): borde y texto red-700 (6,42:1 sobre blanco).
// El rojo sólido (btnDanger) queda para acciones destructivas irreversibles.
export const btnDangerOutline =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-700 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 ${foco}`

// Quitar una línea de una lista repetible: ícono de papelera y texto rojo, sin borde, para no competir con los campos.
export const btnQuitarLinea =
  `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-700 transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 hover:bg-red-50 active:bg-red-100 disabled:cursor-not-allowed disabled:text-slate-500 disabled:hover:bg-transparent ${foco}`

export const cardCls = 'rounded-2xl border border-linea bg-white shadow-card'

// Encabezado de tabla: text-slate-600 mide 7,24:1 sobre slate-50 (slate-400 medía 2,45:1; AA exige 4,5:1)
export const thCls =
  'px-4 py-3 text-left text-sm font-medium text-slate-600'

export const tdCls = 'px-4 py-3 text-sm text-slate-900'

// Texto rojo bajo un input con error de validacion de campo
export const errorTextCls = 'mt-1 block text-xs text-red-700'

// Bloque de error para mutaciones fallidas (query/mutation)
export const errorBlockCls = 'rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'

// Borde rojo para inputs que fallan validacion
export const inputErrorCls = 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/30'

/** @deprecated Formato corto legado (dd-mm hh:mm). Usa fmtFecha/fmtFechaHora de lib/format. */
export function fmtFecha(iso: string) {
  return new Date(iso).toLocaleString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function soloNumeros(e: KeyboardEvent<HTMLInputElement>) {
  const teclasPermitidas = ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']
  if (teclasPermitidas.includes(e.key) || (e.ctrlKey && ['a', 'c', 'v', 'x'].includes(e.key.toLowerCase()))) return
  if (!/^\d$/.test(e.key)) e.preventDefault()
}
