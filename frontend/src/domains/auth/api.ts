import { supabase } from '../../lib/supabase'
import { contrasenaFiltrada, MSG_FILTRADA } from './filtradas'

export async function solicitarRecuperacion(email: string, redirectTo: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) throw new Error('No fue posible enviar el enlace. Espera un minuto e intenta nuevamente.')
}

export async function actualizarPassword(password: string): Promise<void> {
  if (await contrasenaFiltrada(password)) throw new Error(MSG_FILTRADA)
  const { error } = await supabase.auth.updateUser({ password })
  if (!error) {
    // Revoke the account's other sessions so a stolen one dies with the old password; the password is already changed, so a failure here is not reported as one.
    await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined)
    return
  }
  if (['session_not_found', 'session_expired', 'refresh_token_not_found', 'otp_expired', 'bad_jwt'].includes(error.code ?? '')) {
    throw new Error('El enlace expiró, ya fue utilizado o no es válido. Solicita otro enlace.')
  }
  if (error.code === 'insufficient_aal') {
    throw new Error('Tu cuenta usa doble factor. Recarga la página para verificar el código del teléfono.')
  }
  if (error.code === 'same_password') throw new Error('Elige una contraseña diferente de la anterior.')
  throw new Error('No fue posible actualizar la contraseña. Intenta nuevamente o solicita otro enlace.')
}

const MSG_LIMITE_MFA = 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'

/** Factor to verify; `alta` is present only while the account has not finished enrolling. */
export interface PasoMfa {
  factorId: string
  alta?: { qr: string; clave: string }
}

/** True when the account has a verified factor that this session has not passed yet. */
export async function faltaSegundoFactor(): Promise<boolean> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) throw new Error('No fue posible comprobar el doble factor.')
  return data.nextLevel === 'aal2' && data.currentLevel !== 'aal2'
}

export async function prepararMfa(): Promise<PasoMfa> {
  const mensaje = 'No fue posible preparar la verificación. Intenta nuevamente.'
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw new Error(mensaje)
  if (data.totp.length > 0) return { factorId: data.totp[0].id }
  // The secret of an unfinished enrollment cannot be read again, so replace it.
  for (const factor of data.all) {
    const { error: errorBaja } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    if (errorBaja) throw new Error(mensaje)
  }
  const { data: alta, error: errorAlta } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'Ondina' })
  if (errorAlta) throw new Error(errorAlta.status === 429 ? MSG_LIMITE_MFA : mensaje)
  return { factorId: alta.id, alta: { qr: alta.totp.qr_code, clave: alta.totp.secret } }
}

export async function verificarMfa(factorId: string, code: string): Promise<void> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
  if (!error) return
  if (error.code === 'mfa_verification_failed') throw new Error('Código incorrecto o vencido. Escribe el que muestra la app ahora.')
  throw new Error(error.status === 429 ? MSG_LIMITE_MFA : 'No fue posible verificar el código. Intenta nuevamente.')
}
