import type { Agrupacion } from './api'

// Completa con ceros los periodos sin ventas entre el primero y el último, para que el eje de tiempo no se
// comprima. `periodo` es 'AAAA-MM-DD' (inicio del día, semana o mes).
export function serieContinua<T extends { periodo: string; total: number; ventas: number }>(filas: T[], agrupacion: Agrupacion) {
  if (filas.length === 0) return []
  const orden = [...filas].sort((a, b) => a.periodo.localeCompare(b.periodo))
  const porPeriodo = new Map(orden.map((f) => [f.periodo, f]))
  const fin = orden[orden.length - 1].periodo
  const salida: { periodo: string; total: number; ventas: number }[] = []
  const d = new Date(`${orden[0].periodo}T12:00:00Z`)
  for (let i = 0; i < 400; i++) {
    const periodo = d.toISOString().slice(0, 10)
    if (periodo > fin) break
    const f = porPeriodo.get(periodo)
    salida.push({ periodo, total: f?.total ?? 0, ventas: f?.ventas ?? 0 })
    if (agrupacion === 'mes') d.setUTCMonth(d.getUTCMonth() + 1)
    else d.setUTCDate(d.getUTCDate() + (agrupacion === 'semana' ? 7 : 1))
  }
  return salida
}
