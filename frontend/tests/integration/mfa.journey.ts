import { createHmac } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest'
import { createJourneyContext, type JourneyContext } from './support/context'
import { createAnonClient, signIn } from './support/clients'
import { setActiveClient } from './support/registry'
import { actualizarPassword, faltaSegundoFactor, prepararMfa, verificarMfa } from '@/domains/auth/api'

vi.mock('@/lib/supabase', async () => {
  const { supabaseProxy } = await import('./support/registry')
  return { supabase: supabaseProxy }
})

// RFC 6238 code for "now", as the phone app computes it.
function codigoTotp(clave: string) {
  const bits = [...clave.replace(/=+$/, '')].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  const llave = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))
  const contador = Buffer.alloc(8)
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const h = createHmac('sha1', llave).update(contador).digest()
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

let ctx: JourneyContext
beforeAll(() => { ctx = createJourneyContext(inject('recorridos')) })
afterAll(async () => { await ctx?.dispose() })

describe('Doble factor de administración', () => {
  it('con el factor activado, la contraseña sola no lee ni administra nada', async () => {
    const user = ctx.user('admin-b')
    const conFactor = await signIn(ctx.fixtures, user)
    const alta = await conFactor.auth.mfa.enroll({ factorType: 'totp', issuer: 'Ondina' })
    expect(alta.error).toBeNull()
    const factorId = alta.data!.id
    try {
      const totp = alta.data!.type === 'totp' ? alta.data!.totp : null
      const verificado = await conFactor.auth.mfa.challengeAndVerify({ factorId, code: codigoTotp(totp!.secret) })
      expect(verificado.error).toBeNull()
      expect((await conFactor.rpc('listar_usuarios', { p_sucursal_id: null })).error).toBeNull()
      const visibles = await conFactor.from('perfiles').select('id')
      expect(visibles.data!.length).toBeGreaterThan(1)

      const soloClave = await signIn(ctx.fixtures, user)
      expect((await soloClave.rpc('listar_usuarios', { p_sucursal_id: null })).error?.code).toBe('42501')
      expect((await soloClave.from('perfiles').select('id')).data).toEqual([{ id: user.id }])
      expect((await soloClave.from('ventas').select('id')).data).toEqual([])
      // Nor can that session remove the factor to get around it.
      expect((await soloClave.auth.mfa.unenroll({ factorId })).error?.code).toBe('insufficient_aal')
    } finally {
      await ctx.verifier.auth.admin.mfa.deleteFactor({ id: factorId, userId: user.id })
    }
  })

  it('el enlace de recuperación no cambia la contraseña hasta verificar el código', async () => {
    const email = `mfa-${ctx.fixtures.runId}@example.invalid`
    const creado = await ctx.verifier.auth.admin.createUser({ email, password: `Mfa-Original-${ctx.fixtures.runId}-2026`, email_confirm: true })
    expect(creado.error).toBeNull()
    const client = createAnonClient(ctx.fixtures)
    setActiveClient(client)
    try {
      const entrar = async () => {
        const enlace = await ctx.verifier.auth.admin.generateLink({ type: 'recovery', email })
        expect(enlace.error).toBeNull()
        expect((await client.auth.verifyOtp({ type: 'recovery', token_hash: enlace.data.properties!.hashed_token })).error).toBeNull()
      }
      await entrar()
      expect(await faltaSegundoFactor()).toBe(false)
      const { factorId, alta } = await prepararMfa()
      await verificarMfa(factorId, codigoTotp(alta!.clave))

      await entrar()
      const password = `Mfa-Nueva-${ctx.fixtures.runId}-2026`
      expect(await faltaSegundoFactor()).toBe(true)
      await expect(actualizarPassword(password)).rejects.toThrow('Tu cuenta usa doble factor')
      expect(await prepararMfa()).toEqual({ factorId })
      await verificarMfa(factorId, codigoTotp(alta!.clave))
      expect(await faltaSegundoFactor()).toBe(false)
      await actualizarPassword(password)
      expect((await createAnonClient(ctx.fixtures).auth.signInWithPassword({ email, password })).error).toBeNull()
    } finally {
      setActiveClient(null)
      expect((await ctx.verifier.auth.admin.deleteUser(creado.data.user!.id)).error).toBeNull()
    }
  })
})
