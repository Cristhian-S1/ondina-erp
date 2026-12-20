import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { mensajeErrorAutenticacion } from '../lib/errors'
import { btnPrimary, errorBlockCls, inputCls, labelCls } from '../lib/ui'
import { EyeIcon, EyeOffIcon } from '../components/icons-visibilidad'
import logo from '../assets/logo.jpg'

export default function Login() {
  const { perfil, signIn, recovery } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [verPassword, setVerPassword] = useState(false)

  if (recovery) return <Navigate to="/restablecer" replace />
  if (perfil) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      await signIn(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(mensajeErrorAutenticacion(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-gradient-to-br from-brand-50/70 via-slate-100 to-brand-100/60 p-4">
      <form
        className="w-full max-w-sm space-y-5 rounded-2xl border border-brand-200 bg-white p-8 shadow-lg"
        onSubmit={handleSubmit}
      >
        <div className="text-center">
          <img
            src={logo}
            alt="Ondina"
            className="mx-auto mb-3 h-16 w-16 rounded-2xl object-cover shadow-sm"
          />
          <h1 className="text-2xl font-semibold text-brand-900">Ondina</h1>
          <p className="mt-1 text-sm text-slate-600">Inicia sesión para continuar</p>
        </div>

        <div>
          <label htmlFor="login-email" className={labelCls}>Email</label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoComplete="email"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'login-error' : undefined}
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="login-password" className={labelCls}>Contraseña</label>
          <div className="relative">
            <input
              id="login-password"
              type={verPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
              className={`${inputCls} pr-12`}
            />
            <button
              type="button"
              onClick={() => setVerPassword((value) => !value)}
              aria-pressed={verPassword}
              className="absolute top-1 right-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-lg text-slate-500 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              <span className="sr-only">Mostrar contraseña</span>
              {verPassword ? <EyeOffIcon data-icono="ocultar" className="h-5 w-5" /> : <EyeIcon data-icono="ver" className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {location.state?.passwordReset && <p role="status" className="text-sm text-emerald-800">Contraseña actualizada. Inicia sesión con tu nueva contraseña.</p>}

        {error && (
          <p id="login-error" role="alert" className={errorBlockCls}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className={`${btnPrimary} w-full`}
        >
          {submitting ? 'Entrando...' : 'Ingresar'}
        </button>
        {/* shortcut: Supabase's built-in mailer only reaches project team members; restore the /recuperar link once custom SMTP is configured. */}
        <p className="text-center text-sm text-slate-600">¿Olvidaste tu contraseña? Pide al administrador que la restablezca.</p>
      </form>
    </div>
  )
}
