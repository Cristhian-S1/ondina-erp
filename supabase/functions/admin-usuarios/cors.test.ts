// Runs with Deno (`deno test`) and with Node (`node --test --experimental-strip-types`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cabecerasCors, origenPermitido } from './cors.ts'

const lista = 'https://ondina-erp.vercel.app, http://localhost:5173,https://ondina-*-equipo.vercel.app'

test('allows listed exact origins', () => {
  assert.equal(origenPermitido('https://ondina-erp.vercel.app', lista), true)
  assert.equal(origenPermitido('http://localhost:5173', lista), true)
})

test('wildcard covers one DNS label only', () => {
  assert.equal(origenPermitido('https://ondina-abc123-equipo.vercel.app', lista), true)
  assert.equal(origenPermitido('https://ondina-a.evil.com-equipo.vercel.app', lista), false)
  assert.equal(origenPermitido('https://ondina-x-equipo.vercel.app.evil.com', lista), false)
  assert.equal(origenPermitido('https://ondina--otro.vercel.app', lista), false)
})

test('rejects other, missing or look-alike origins', () => {
  assert.equal(origenPermitido('https://evil.example', lista), false)
  assert.equal(origenPermitido('https://ondina-erpXvercel.app', lista), false)
  assert.equal(origenPermitido('http://ondina-erp.vercel.app', lista), false)
  assert.equal(origenPermitido(null, lista), false)
  assert.equal(origenPermitido('https://ondina-erp.vercel.app', undefined), false)
  assert.equal(origenPermitido('https://ondina-erp.vercel.app', ''), false)
  assert.equal(origenPermitido('https://a.b', '*'), false)
})

test('headers echo only an allowed origin and always vary on Origin', () => {
  assert.equal(cabecerasCors('https://ondina-erp.vercel.app', lista)['Access-Control-Allow-Origin'], 'https://ondina-erp.vercel.app')
  const negada = cabecerasCors('https://evil.example', lista)
  assert.equal('Access-Control-Allow-Origin' in negada, false)
  assert.equal(negada.Vary, 'Origin')
})
