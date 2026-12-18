// Runs with Deno (`deno test`) and with Node (`node --test --experimental-strip-types`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contrasenaFiltrada } from './filtradas.ts'

// SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
const respuesta = (cuerpo: string, status = 200) => (async () => new Response(cuerpo, { status })) as typeof fetch

test('sends only the 5-char prefix and detects a listed suffix', async () => {
  let url = ''
  const pedir = (async (u: string) => { url = u; return new Response('1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\nABC:1') }) as typeof fetch
  assert.equal(await contrasenaFiltrada('password', pedir), true)
  assert.equal(url, 'https://api.pwnedpasswords.com/range/5BAA6')
})

test('ignores padding entries and absent suffixes', async () => {
  assert.equal(await contrasenaFiltrada('password', respuesta('1E4C9B93F3F0682250B6CF8331B7EE68FD8:0')), false)
  assert.equal(await contrasenaFiltrada('password', respuesta('0000000000000000000000000000000000:5')), false)
})

test('fails open when HIBP errors or is unreachable', async () => {
  assert.equal(await contrasenaFiltrada('password', respuesta('', 503)), false)
  assert.equal(await contrasenaFiltrada('password', (async () => { throw new Error('red') }) as typeof fetch), false)
})
