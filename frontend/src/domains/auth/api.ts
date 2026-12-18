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
  if (error.code === 'same_password') throw new Error('Elige una contraseña diferente de la anterior.')
  throw new Error('No fue posible actualizar la contraseña. Intenta nuevamente o solicita otro enlace.')
}
