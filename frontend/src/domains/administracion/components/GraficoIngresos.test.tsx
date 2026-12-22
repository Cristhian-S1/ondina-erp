import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarraProporcion, GraficoPeriodo } from './GraficoIngresos'
import { serieContinua } from '../serie'

const punto = (clave: string, total: number) => ({ clave, etiqueta: clave, total, ventas: 1 })

describe('GraficoIngresos', () => {
  it('dibuja columnas proporcionales al mayor total y rotula extremos y máximo', () => {
    render(<GraficoPeriodo puntos={[punto('14-12', 4000), punto('15-12', 0), punto('18-12', 1000)]} />)
    const grafico = screen.getByTestId('grafico-periodo')
    expect(grafico).toHaveAttribute('aria-hidden', 'true')
    const alturas = [...grafico.querySelectorAll<HTMLElement>('.bg-brand-600')].map((b) => b.style.height)
    expect(alturas).toEqual(['100%', '0%', '25%'])
    expect(grafico).toHaveTextContent('$4.000')
  })

  it('no dibuja nada con un solo periodo o sin ingresos', () => {
    const { container, rerender } = render(<GraficoPeriodo puntos={[punto('14-12', 4000)]} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<GraficoPeriodo puntos={[punto('14-12', 0), punto('15-12', 0)]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('la barra de proporción mide el total contra el mayor del grupo', () => {
    render(<BarraProporcion total={1000} max={5000} />)
    expect(screen.getByTestId('barra-proporcion').firstElementChild).toHaveStyle({ width: '20%' })
  })

  it('completa con ceros los días, semanas y meses sin ventas', () => {
    const f = (periodo: string, total: number) => ({ periodo, total, ventas: 1 })
    expect(serieContinua([f('2026-12-18', 1000), f('2026-12-14', 4000)], 'dia').map((p) => [p.periodo, p.total]))
      .toEqual([['2026-12-14', 4000], ['2026-12-15', 0], ['2026-12-16', 0], ['2026-12-17', 0], ['2026-12-18', 1000]])
    expect(serieContinua([f('2026-11-30', 1), f('2026-12-14', 2)], 'semana').map((p) => p.periodo)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14'])
    expect(serieContinua([f('2026-10-01', 1), f('2026-12-01', 2)], 'mes').map((p) => p.periodo)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01'])
  })
})
