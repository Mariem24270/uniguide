import { useContext } from 'react'
import { AuthContext } from './AuthContext'

/** Accès à la session : { user, status, login, register, loginWithGoogle, logout, updateProfile }. */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans <AuthProvider>.')
  return context
}
