import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useAuth } from '../../context/auth-context'
import { btnPrimary, btnSecondary, errorBlockCls, errorTextCls, inputCls, inputErrorCls, labelCls } from '../../lib/ui'
import AuthCard from './AuthCard'
import { prepararMfa, verificarMfa } from './api'
import { codigoMfaSchema } from './schemas'

/** Shown until an administrator's session passes the second factor: before the ERP and before a password reset. */
export default function VerificacionMfa({ onVerificado }: { onVerificado?: () => void }) {
  const { perfil, signOut } = useAuth()
  const [error, setError] = useState<string | null>(null)
  // A refetch would replace the QR the user is scanning; gcTime 0 drops the secret on leaving.
  const paso = useQuery({
    queryKey: ['mfa', perfil?.id], queryFn: prepararMfa,
    staleTime: Infinity, gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  })
  const { register, handleSubmit, resetField, formState: { errors, isSubmitting, isSubmitSuccessful } } =
    useForm<z.input<typeof codigoMfaSchema>, unknown, z.output<typeof codigoMfaSchema>>({
      resolver: zodResolver(codigoMfaSchema), defaultValues: { codigo: '' },
    })

  async function submit({ codigo }: z.output<typeof codigoMfaSchema>) {
    if (!paso.data) return
    setError(null)
    try {
      // On success Supabase emits the verified session and AuthProvider opens the ERP.
      await verificarMfa(paso.data.factorId, codigo)
      onVerificado?.()
    } catch (cause) {
      resetField('codigo')
      setError(cause instanceof Error ? cause.message : 'No fue posible verificar el código. Intenta nuevamente.')
    }
  }

  const alta = paso.data?.alta
  const verificando = isSubmitting || (isSubmitSuccessful && !error)
  return (
    <AuthCard
      title={alta ? 'Activa el doble factor' : 'Verificación en dos pasos'}
      pie={<button type="button" onClick={() => void signOut().catch(() => {})} className={`${btnSecondary} w-full`}>Cerrar sesión</button>}
    >
      {paso.isPending && <p role="status" className="text-sm text-slate-600">Preparando la verificación...</p>}
      {paso.isError && (
        <div className="space-y-3">
          <p role="alert" className={errorBlockCls}>{paso.error.message}</p>
          <button type="button" onClick={() => void paso.refetch()} className={`${btnPrimary} w-full`}>Reintentar</button>
        </div>
      )}
      {alta && (
        <div className="space-y-3 text-sm text-slate-700">
          <p>Las cuentas de administración necesitan un código del teléfono además de la contraseña.</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Instala una app de autenticación, como Google Authenticator o Microsoft Authenticator.</li>
            <li>Escanea este código con la app.</li>
            <li>Escribe abajo los 6 números que muestra.</li>
          </ol>
          <img src={alta.qr} alt="Código QR para la app de autenticación" className="mx-auto h-44 w-44" />
          <p>
            ¿No puedes escanearlo? Escribe esta clave en la app:{' '}
            <code className="break-all font-semibold text-slate-900">{alta.clave}</code>
          </p>
        </div>
      )}
      {paso.data && (
        <form noValidate onSubmit={handleSubmit(submit)} className="space-y-5" aria-busy={verificando}>
          <div>
            <label htmlFor="codigo-mfa" className={labelCls}>Código de 6 números</label>
            <input
              id="codigo-mfa" type="text" inputMode="numeric" autoComplete="one-time-code" {...register('codigo')}
              aria-invalid={!!errors.codigo} aria-describedby={errors.codigo ? 'codigo-mfa-error' : undefined}
              className={`${inputCls} ${errors.codigo ? inputErrorCls : ''}`}
            />
            {errors.codigo && <p id="codigo-mfa-error" className={errorTextCls}>{errors.codigo.message}</p>}
          </div>
          {error && <p role="alert" className={errorBlockCls}>{error}</p>}
          <button className={`${btnPrimary} w-full`} disabled={verificando}>
            {verificando ? 'Verificando...' : 'Verificar'}
          </button>
        </form>
      )}
    </AuthCard>
  )
}
