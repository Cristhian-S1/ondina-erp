// HU-10 (#58) / #126: Auth operations for user administration.
// Every authorization rule is in the database RPCs, which run with the caller's JWT before
// the service key touches Auth; this function never decides who may do what.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { cabecerasCors } from './cors.ts'
import { contrasenaFiltrada, MSG_FILTRADA } from './filtradas.ts'

const BANEO = '876000h' // ~100 years: the account stays banned until reactivated.
const respuesta = (body: unknown, status = 200) => Response.json(body, { status })
const fallo = (e: { message: string; code?: string }) =>
  respuesta({ error: e.message }, e.code === '42501' ? 403 : e.code === 'P0002' ? 404 : 400)

// Mirrors supabase/config.toml [auth] password policy.
const passwordValida = (p: unknown): p is string =>
  typeof p === 'string' && p.length >= 10 && p.length <= 72 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)
const MSG_PASSWORD = 'La contraseña debe tener al menos 10 caracteres, con mayúsculas, minúsculas y números.'

async function manejar(req: Request): Promise<Response> {
  if (req.method !== 'POST') return respuesta({ error: 'Método no permitido.' }, 405)
  const authorization = req.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return respuesta({ error: 'Inicia sesión nuevamente.' }, 401)

  const url = Deno.env.get('SUPABASE_URL')!
  const comoUsuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return respuesta({ error: 'Solicitud inválida.' }, 400)
  }
  const id = typeof body.id === 'string' ? body.id : ''

  if (body.accion === 'crear') {
    const datos = {
      p_nombres: body.nombres, p_apellidos: body.apellidos, p_rut: body.rut ?? null,
      p_telefono: body.telefono ?? null, p_rol: body.rol, p_sucursal_id: body.sucursal_id ?? null,
    }
    const previo = await comoUsuario.rpc('preparar_alta_usuario', datos)
    if (previo.error) return fallo(previo.error)
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return respuesta({ error: 'Correo no válido.' }, 400)
    if (!passwordValida(body.password)) return respuesta({ error: MSG_PASSWORD }, 400)
    if (await contrasenaFiltrada(body.password)) return respuesta({ error: MSG_FILTRADA }, 400)

    const creado = await admin.auth.admin.createUser({ email, password: body.password, email_confirm: true })
    if (creado.error) {
      if (creado.error.code === 'email_exists') return respuesta({ error: 'Ya existe una cuenta con ese correo.' }, 409)
      if (creado.error.code === 'weak_password') return respuesta({ error: MSG_PASSWORD }, 400)
      console.error('createUser', creado.error.code, creado.error.status)
      return respuesta({ error: 'No se pudo crear la cuenta. Intenta de nuevo.' }, 502)
    }
    const nuevoId = creado.data.user.id
    const perfil = await comoUsuario.rpc('registrar_perfil_usuario', { p_id: nuevoId, ...datos })
    if (perfil.error) {
      // Undo the Auth account so a retry with the same email works and no orphan remains.
      const borrado = await admin.auth.admin.deleteUser(nuevoId)
      if (borrado.error) console.error('deleteUser after failed profile', nuevoId, borrado.error.code)
      return fallo(perfil.error)
    }
    return respuesta({ id: nuevoId })
  }

  if (body.accion === 'password') {
    if (!passwordValida(body.password)) return respuesta({ error: MSG_PASSWORD }, 400)
    const permiso = await comoUsuario.rpc('autorizar_cambio_password', { p_id: id })
    if (permiso.error) return fallo(permiso.error)
    if (await contrasenaFiltrada(body.password)) return respuesta({ error: MSG_FILTRADA }, 400)
    const cambio = await admin.auth.admin.updateUserById(id, { password: body.password })
    if (cambio.error) {
      console.error('updateUserById password', cambio.error.code)
      return respuesta({ error: cambio.error.code === 'weak_password' ? MSG_PASSWORD : 'No se pudo cambiar la contraseña.' }, 502)
    }
    return respuesta({ ok: true })
  }

  if (body.accion === 'estado') {
    if (typeof body.activo !== 'boolean') return respuesta({ error: 'Estado no válido.' }, 400)
    const estado = await comoUsuario.rpc('cambiar_estado_usuario', { p_id: id, p_activo: body.activo })
    if (estado.error) return fallo(estado.error)
    const baneo = await admin.auth.admin.updateUserById(id, { ban_duration: body.activo ? 'none' : BANEO })
    if (baneo.error) {
      console.error('updateUserById ban', baneo.error.code)
      // The profile change already took effect: data access follows it even without the ban.
      return respuesta({ ok: true, aviso: body.activo
        ? 'Cuenta reactivada, pero el inicio de sesión sigue bloqueado. Intenta reactivarla de nuevo.'
        : 'Cuenta desactivada; no puede ver ni registrar datos. El bloqueo de inicio de sesión falló: intenta de nuevo.' })
    }
    return respuesta({ ok: true })
  }

  return respuesta({ error: 'Acción no válida.' }, 400)
}

Deno.serve(async (req) => {
  const cors = cabecerasCors(req.headers.get('Origin'), Deno.env.get('ALLOWED_ORIGINS'))
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const res = await manejar(req)
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v)
  return res
})
