import { describe, expect, it } from 'vitest'
import { normalizarRut, rutValido } from './rut'

describe('rut', () => {
  it('acepta RUT con puntos, guion y K minúscula', () => {
    expect(rutValido('12.345.678-5')).toBe(true)
    expect(rutValido('11.111.111-1')).toBe(true)
    expect(rutValido('10.000.013-k')).toBe(true)
    expect(normalizarRut('10.000.013-k')).toBe('10000013-K')
  })
  it('rechaza dígito verificador o formato incorrecto', () => {
    expect(rutValido('12.345.678-9')).toBe(false)
    expect(rutValido('12345678')).toBe(false)
    expect(rutValido('')).toBe(false)
  })
})
