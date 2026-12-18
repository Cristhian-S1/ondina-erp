import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

// The logic is tested in supabase/functions/admin-usuarios/filtradas.test.ts; this guards the copy.
const codigo = (ruta: string) =>
  readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), 'utf8').replace(/\r/g, '').split('\n').filter((l) => !l.startsWith('//')).join('\n')

it('stays identical to the Edge Function copy, apart from comments', () => {
  expect(codigo('./filtradas.ts')).toBe(codigo('../../../../supabase/functions/admin-usuarios/filtradas.ts'))
})
