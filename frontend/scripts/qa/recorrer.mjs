// Browser QA walk: signs in as each role and visits its routes at 390px and 1280px.
// Reports console/page errors, HTTP >= 400, horizontal overflow, error alerts and redirects.
// With --monkey it also unleashes gremlins.js (seeded, 400 actions) on every route.
//
//   QA_CUENTAS=<file with "email password [totp-secret]" lines> node scripts/qa/recorrer.mjs [--monkey]
// Administrators need the third column: the key shown when their second factor was enrolled.
// Optional: QA_BASE_URL (default http://localhost:5173), QA_PLAN (default plan.dev.json), CHROME (browser path).
// Never point it at production: the monkey types into forms and can create records.
import { createHmac } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const BASE = process.env.QA_BASE_URL ?? 'http://localhost:5173'
if (/ondina-erp\.vercel\.app|rhivlzwtobhiguzmkiat/.test(BASE)) throw new Error('QA no se ejecuta contra producción.')
if (!process.env.QA_CUENTAS) throw new Error('Define QA_CUENTAS con la ruta al archivo de cuentas (fuera del repositorio).')
const MONKEY = process.argv.includes('--monkey')
const plan = JSON.parse(fs.readFileSync(process.env.QA_PLAN ?? path.join(aqui, 'plan.dev.json'), 'utf8'))
const claves = Object.fromEntries(fs.readFileSync(process.env.QA_CUENTAS, 'utf8').split(/\r?\n/)
  .map((l) => l.trim().split(/\s+/)).filter((p) => p.length >= 2 && p[0].includes('@')).map(([email, clave, totp]) => [email, { clave, totp }]))

// RFC 6238 code for "now", as the phone app computes it.
function codigoTotp(secreto) {
  const bits = [...secreto.replace(/=+$/, '')].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  const contador = Buffer.alloc(8)
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))).update(contador).digest()
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}
const gremlins = createRequire(import.meta.url).resolve('gremlins.js/dist/gremlins.min.js')

const hallazgos = new Set()
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
for (const { email, rutas, denegadas = [], sinMonkey = [] } of plan) {
  if (!claves[email]) { hallazgos.add(`${email}: sin contraseña en QA_CUENTAS`); continue }
  for (const ancho of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho < 600 ? 844 : 800 } })
    const page = await ctx.newPage()
    let ruta = '/login'
    const anotar = (m) => hallazgos.add(`${email} ${ancho}px ${ruta} ${m}`)
    page.on('console', (m) => { if (m.type() === 'error') anotar(`console: ${m.text().slice(0, 160)}`) })
    page.on('pageerror', (e) => anotar(`pageerror: ${e.message.slice(0, 160)}`))
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/auth/v1/user')) anotar(`HTTP ${r.status()} ${r.url().replace(/\?.*/, '').slice(-70)}`) })
    await page.goto(BASE + '/login')
    await page.fill('input[type="email"]', email)
    await page.fill('#login-password', claves[email].clave)
    await page.keyboard.press('Enter')
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 }).catch(() => anotar('no pudo iniciar sesión'))
    await page.waitForLoadState('networkidle').catch(() => {})
    if (await page.locator('#codigo-mfa').count()) {
      const { totp } = claves[email]
      if (!totp) { anotar('pide doble factor: agrega la clave TOTP en QA_CUENTAS'); await ctx.close(); continue }
      await page.fill('#codigo-mfa', codigoTotp(totp))
      await page.keyboard.press('Enter')
      await page.locator('#codigo-mfa').waitFor({ state: 'detached', timeout: 15000 }).catch(() => anotar('no pasó el doble factor'))
    }
    for (ruta of [...rutas, ...denegadas]) {
      await page.goto(BASE + ruta)
      await page.waitForLoadState('networkidle').catch(() => {})
      const info = await page.evaluate(() => ({
        desborde: document.documentElement.scrollWidth > window.innerWidth + 1 ? `${document.documentElement.scrollWidth}>${window.innerWidth}` : '',
        alerta: [...document.querySelectorAll('[role="alert"]')].map((e) => e.textContent?.trim()).filter(Boolean).join(' | '),
        url: location.pathname,
      }))
      const negada = denegadas.includes(ruta)
      if (negada && info.url === ruta) anotar('ruta que debía estar denegada se abrió')
      if (negada) continue
      if (info.url !== ruta) anotar(`redirigido a ${info.url}`)
      if (info.desborde) anotar(`desborde horizontal ${info.desborde}`)
      if (info.alerta) anotar(`alerta: ${info.alerta.slice(0, 160)}`)
      // Pages where random clicks could deactivate users or change the catalog stay out of the monkey run.
      if (!MONKEY || sinMonkey.includes(ruta)) continue
      await page.addScriptTag({ path: gremlins })
      await page.evaluate(() => {
        window.print = () => {}
        // Keep the horde on this page and session: no navigation links, no sign-out.
        document.addEventListener('click', (e) => {
          const t = e.target instanceof Element ? e.target : null
          if (t?.closest('a[href]') || /Cerrar sesión/i.test(t?.closest('button')?.textContent ?? '')) { e.preventDefault(); e.stopPropagation() }
        }, true)
        const g = window.gremlins
        return g.createHorde({ randomizer: new g.Chance(42), strategies: [g.strategies.distribution({ nb: 400, delay: 5 })] }).unleash()
      }).catch((e) => anotar(`gremlins: ${e.message.slice(0, 120)}`))
      if (!(await page.evaluate(() => !!document.querySelector('main')).catch(() => false))) anotar(`sin contenido tras gremlins (url ${page.url()})`)
    }
    await ctx.close()
  }
}
await browser.close()
console.log(hallazgos.size ? [...hallazgos].join('\n') : 'Sin hallazgos.')
process.exitCode = hallazgos.size ? 1 : 0
