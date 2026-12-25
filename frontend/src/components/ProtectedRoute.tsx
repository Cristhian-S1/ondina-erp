import { lazy, Suspense } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import type { Role } from '../types'

const VerificacionMfa = lazy(() => import('../domains/auth/VerificacionMfa'))

interface ProtectedRouteProps {
  roles?: Role[]
}

export default function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const { perfil, loading, recovery, mfaPendiente } = useAuth()

  if (recovery) return <Navigate to="/restablecer" replace />

  const cargando = (
    <div className="flex min-h-svh items-center justify-center">
      <p className="text-sm text-slate-600">Cargando...</p>
    </div>
  )
  if (loading) return cargando
  if (!perfil) return <Navigate to="/login" replace />
  if (mfaPendiente) return <Suspense fallback={cargando}><VerificacionMfa /></Suspense>
  if (roles && !roles.includes(perfil.rol)) return <Navigate to="/" replace />

  return <Outlet />
}
