import type { ReporteVentas } from './api'

// Excel en es-CL abre con ";" como separador; el BOM conserva tildes.
function celda(v: string | number) {
  // Prefijo ' para que Excel no ejecute texto que empiece como fórmula.
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function reporteACsv(r: ReporteVentas, etiquetaPeriodo: (periodo: string) => string): string {
  const filas: (string | number)[][] = [
    ['Sección', 'Nombre', 'Ingresos', 'Ventas', 'Unidades', 'Comisión'],
    ['Total', '', r.total, r.ventas, r.unidades, ''],
    ...r.por_periodo.map((f) => ['Periodo', etiquetaPeriodo(f.periodo), f.total, f.ventas, f.unidades, '']),
    ...r.por_vendedor.map((f) => ['Vendedor', f.vendedor ?? 'Vendedor', f.total, f.ventas, f.unidades, f.comision]),
    ...r.por_producto.map((f) => ['Producto', f.producto, f.total, f.ventas, f.unidades, '']),
  ]
  return '﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n')
}

export function descargarCsv(nombre: string, contenido: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}
