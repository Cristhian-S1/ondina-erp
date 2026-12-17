import { describe, expect, it } from 'vitest'
import { leerFilasImportacion } from './importacion'

describe('leerFilasImportacion', () => {
  it('omite el encabezado y las líneas vacías y completa columnas faltantes', () => {
    const filas = leerFilasImportacion('nombre;direccion;telefono\r\nKiosco Uno; Calle 1 ;+56 9 1111 1111\n\nKiosco Dos;Calle 2')
    expect(filas).toHaveLength(2)
    expect(filas[0]).toMatchObject({ nombre: 'Kiosco Uno', direccion: 'Calle 1', telefono: '+56 9 1111 1111', rut: '' })
    expect(filas[1]).toMatchObject({ nombre: 'Kiosco Dos', direccion: 'Calle 2', bidones: '' })
  })
})
