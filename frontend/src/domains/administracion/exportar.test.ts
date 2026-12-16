import { describe, expect, it } from 'vitest'
import { reporteACsv } from './exportar'

describe('reporteACsv', () => {
  it('arma filas separadas por ; con BOM y escapa texto peligroso', () => {
    const csv = reporteACsv({
      total: 7000, ventas: 2, unidades: 7,
      por_periodo: [{ periodo: '2026-12-15', total: 7000, ventas: 2, unidades: 7 }],
      por_vendedor: [{ vendedor_id: 'v', vendedor: 'Ana; "Pérez"', total: 7000, ventas: 2, unidades: 7, comision: 350 }],
      por_producto: [{ producto_id: 'p', producto: '=HYPERLINK("x")', total: 7000, ventas: 2, unidades: 7 }],
    }, (p) => `Día ${p}`)
    const lineas = csv.slice(1).split('\r\n')
    expect(csv.startsWith('﻿')).toBe(true)
    expect(lineas).toEqual([
      'Sección;Nombre;Ingresos;Ventas;Unidades;Comisión',
      'Total;;7000;2;7;',
      'Periodo;Día 2026-12-15;7000;2;7;',
      'Vendedor;"Ana; ""Pérez""";7000;2;7;350',
      `Producto;"'=HYPERLINK(""x"")";7000;2;7;`,
    ])
  })
})
