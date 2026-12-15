import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, tokenStore } from '../lib/api'
import { AuthContext } from './AuthContext'
import { requestGoogleAuthCode } from './google'

/**
 * Gère la session de l'utilisateur.
 * status : 'loading' (vérification au démarrage) | 'authenticated' | 'anonymous'
 */
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() => (tokenStore.access ? 'loading' : 'anonymous'))

  // Au démarrage : si un jeton est stocké, on récupère le profil.
  useEffect(() => {
    if (!tokenStore.access) return
    let cancelled = false
    apiFetch('/auth/me/')
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        tokenStore.clear()
        setStatus('anonymous')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const startSession = useCallback((data) => {
    tokenStore.save(data)
    setUser(data.user)
    setStatus('authenticated')
    return data
  }, [])

  const login = useCallback(
    async (credentials) => startSession(await apiFetch('/auth/login/', { method: 'POST', body: credentials, auth: false })),
    [startSession],
  )

  const register = useCallback(
    async (payload) => startSession(await apiFetch('/auth/register/', { method: 'POST', body: payload, auth: false })),
    [startSession],
  )

  const registerInstitution = useCallback(
    async (payload) =>
      startSession(await apiFetch('/auth/register-institution/', { method: 'POST', body: payload, auth: false })),
    [startSession],
  )

  /** Active un compte invité (enseignant) en choisissant son mot de passe. */
  const acceptInvitation = useCallback(
    async (token, payload) =>
      startSession(
        await apiFetch(`/auth/invitations/${encodeURIComponent(token)}/`, { method: 'POST', body: payload, auth: false }),
      ),
    [startSession],
  )

  /** Ouvre Google, puis fait vérifier le code par le backend (création ou récupération du compte). */
  const loginWithGoogle = useCallback(async () => {
    const code = await requestGoogleAuthCode()
    const data = await apiFetch('/auth/google/', {
      method: 'POST',
      body: { code },
      auth: false,
      headers: { 'X-Requested-With': 'XmlHttpRequest' },
    })
    return startSession(data)
  }, [startSession])

  const updateProfile = useCallback(async (changes) => {
    const me = await apiFetch('/auth/me/', { method: 'PATCH', body: changes })
    setUser(me)
    return me
  }, [])

  /** Recharge le profil (par exemple après la validation de l'établissement). */
  const refreshUser = useCallback(async () => {
    const me = await apiFetch('/auth/me/')
    setUser(me)
    return me
  }, [])

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo(
    () => ({ user, status, login, register, registerInstitution, acceptInvitation, loginWithGoogle, updateProfile, refreshUser, logout }),
    [user, status, login, register, registerInstitution, acceptInvitation, loginWithGoogle, updateProfile, refreshUser, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
