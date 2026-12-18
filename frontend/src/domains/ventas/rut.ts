// RUT chileno: cuerpo de 1 a 8 dígitos y dígito verificador (módulo 11). Se guarda sin puntos.
export function normalizarRut(valor: string): string {
  return valor.replace(/[^0-9kK-]/g, '').toUpperCase()
}

export function rutValido(valor: string): boolean {
  const rut = normalizarRut(valor)
  const coincide = /^(\d{1,8})-([\dK])$/.exec(rut)
  if (!coincide) return false
  let suma = 0
  let factor = 2
  for (const digito of [...coincide[1]].reverse()) {
    suma += Number(digito) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const resto = 11 - (suma % 11)
  const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)
  return coincide[2] === esperado
}
