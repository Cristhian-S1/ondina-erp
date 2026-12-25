import { beforeEach, describe, expect, it, vi } from 'vitest'
import { actualizarPassword, faltaSegundoFactor, prepararMfa, solicitarRecuperacion, verificarMfa } from './api'
import { restablecerSchema, solicitudSchema } from './schemas'

const auth = vi.hoisted(() => ({ resetPasswordForEmail: vi.fn(), updateUser: vi.fn(), signOut: vi.fn() }))
const mfa = vi.hoisted(() => ({ listFactors: vi.fn(), enroll: vi.fn(), unenroll: vi.fn(), challengeAndVerify: vi.fn(), getAuthenticatorAssuranceLevel: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { ...auth, mfa } } }))
const filtradas = vi.hoisted(() => ({ contrasenaFiltrada: vi.fn(), MSG_FILTRADA: 'Esta contraseña aparece en filtraciones de datos conocidas. Elige otra.' }))
vi.mock('./filtradas', () => filtradas)
beforeEach(() => vi.resetAllMocks())

it.each([['aal1', 'aal2', true], ['aal2', 'aal2', false], ['aal1', 'aal1', false]])(
  'asks for the code only when a verified factor is pending: %s of %s', async (currentLevel, nextLevel, falta) => {
    mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel, nextLevel }, error: null })
    await expect(faltaSegundoFactor()).resolves.toBe(falta)
  },
)
it('passes the email and exact public redirect to Supabase', async () => {
  auth.resetPasswordForEmail.mockResolvedValue({ error: null })
  await solicitarRecuperacion('persona@example.invalid', 'https://app.example/restablecer')
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('persona@example.invalid', {
    redirectTo: 'https://app.example/restablecer',
  })
})
it('does not expose backend recovery errors or account existence', async () => {
  auth.resetPasswordForEmail.mockResolvedValue({ error: { message: 'private diagnostic' } })
  await expect(solicitarRecuperacion('persona@example.invalid', 'https://app.example/restablecer'))
    .rejects.toThrow('No fue posible enviar el enlace. Espera un minuto e intenta nuevamente.')
})
it('updates the password and revokes the other sessions', async () => {
  auth.updateUser.mockResolvedValue({ error: null })
  auth.signOut.mockResolvedValue({ error: null })
  await actualizarPassword('NuevaClave2026')
  expect(auth.updateUser).toHaveBeenCalledWith({ password: 'NuevaClave2026' })
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
})
it.each(['session_not_found', 'session_expired', 'refresh_token_not_found', 'otp_expired', 'bad_jwt'])(
  'maps invalid recovery session %s into an actionable Spanish message', async (code) => {
    auth.updateUser.mockResolvedValue({ error: { code } })
    await expect(actualizarPassword('NuevaClave2026')).rejects.toThrow('Solicita otro enlace.')
  },
)
it('rejects a leaked password before calling Supabase', async () => {
  filtradas.contrasenaFiltrada.mockResolvedValue(true)
  await expect(actualizarPassword('Password123')).rejects.toThrow('filtraciones de datos conocidas')
  expect(auth.updateUser).not.toHaveBeenCalled()
})
it('explains the same-password rejection', async () => {
  auth.updateUser.mockResolvedValue({ error: { code: 'same_password' } })
  await expect(actualizarPassword('NuevaClave2026')).rejects.toThrow('Elige una contraseña diferente')
})
it.each(['Abc123456', 'ABCDEFGHIJ1', 'abcdefghij1', 'Abcdefghij'])(
  'matches config.toml password policy, rejecting %s', (password) => {
    expect(restablecerSchema.safeParse({ password, confirm: password }).success).toBe(false)
  },
)
it('accepts the policy boundary and rejects different confirmation', () => {
  expect(restablecerSchema.safeParse({ password: 'Abcdefghi1', confirm: 'Abcdefghi1' }).success).toBe(true)
  expect(restablecerSchema.safeParse({ password: 'Abcdefghi1', confirm: 'OtherValue1' }).success).toBe(false)
  expect(solicitudSchema.safeParse({ email: 'invalid' }).success).toBe(false)
})

describe('second factor', () => {
  it('asks only for the code when the account already has a verified factor', async () => {
    mfa.listFactors.mockResolvedValue({ data: { totp: [{ id: 'f1' }], all: [{ id: 'f1' }] }, error: null })
    await expect(prepararMfa()).resolves.toEqual({ factorId: 'f1' })
    expect(mfa.enroll).not.toHaveBeenCalled()
    expect(mfa.unenroll).not.toHaveBeenCalled()
  })
  it('replaces an unfinished enrollment with a new QR', async () => {
    mfa.listFactors.mockResolvedValue({ data: { totp: [], all: [{ id: 'viejo' }] }, error: null })
    mfa.unenroll.mockResolvedValue({ error: null })
    mfa.enroll.mockResolvedValue({ data: { id: 'f2', totp: { qr_code: 'data:qr', secret: 'ABC' } }, error: null })
    await expect(prepararMfa()).resolves.toEqual({ factorId: 'f2', alta: { qr: 'data:qr', clave: 'ABC' } })
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: 'viejo' })
  })
  it('explains a wrong code and hides other backend errors', async () => {
    mfa.challengeAndVerify.mockResolvedValueOnce({ error: { code: 'mfa_verification_failed', status: 422 } })
    await expect(verificarMfa('f1', '000000')).rejects.toThrow('Código incorrecto o vencido')
    mfa.challengeAndVerify.mockResolvedValueOnce({ error: { code: 'x', status: 429 } })
    await expect(verificarMfa('f1', '000000')).rejects.toThrow('Demasiados intentos')
    mfa.challengeAndVerify.mockResolvedValueOnce({ error: { code: 'x', status: 500, message: 'private diagnostic' } })
    await expect(verificarMfa('f1', '000000')).rejects.toThrow('No fue posible verificar el código')
  })
})
