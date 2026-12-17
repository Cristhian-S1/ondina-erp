import type { FilaImportacion } from './api'

export const COLUMNAS = ['nombre', 'direccion', 'telefono', 'rut', 'nombre_local', 'nombre_dueno', 'tipo', 'bidones'] as const

// Una fila por línea, columnas separadas por ";" (como exporta Excel en Chile). Encabezado opcional.
export function leerFilasImportacion(texto: string): FilaImportacion[] {
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lineas[0]?.toLowerCase().startsWith('nombre;')) lineas.shift()
  return lineas.map((linea) => {
    const celdas = linea.split(';').map((c) => c.trim())
    return Object.fromEntries(COLUMNAS.map((col, i) => [col, celdas[i] ?? ''])) as unknown as FilaImportacion
  })
}
