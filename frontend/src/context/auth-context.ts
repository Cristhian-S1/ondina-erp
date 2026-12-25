import { createContext, useContext } from 'react'
import type { Perfil } from '../types'

export interface AuthContextValue {
  perfil: Perfil | null
  recovery?: boolean
  /** An administrator whose session has not passed the second factor yet. */
  mfaPendiente?: boolean
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  }
  return context
}
