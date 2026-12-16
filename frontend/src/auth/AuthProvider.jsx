import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, revokeSession, session, SESSION_KEY } from '../lib/api'
import { AuthContext } from './AuthContext'
import { requestGoogleAuthCode } from './google'

/**
 * Gère la session de l'utilisateur.
 * status : 'loading' (vérification au démarrage) | 'authenticated' | 'anonymous'
 */
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() => (session.exists ? 'loading' : 'anonymous'))

  // Au démarrage : si une session existe, on la reprend et on récupère le profil.
  useEffect(() => {
    if (!session.exists) return
    let cancelled = false
    apiFetch('/auth/me/')
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        session.clear()
        setStatus('anonymous')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const startSession = useCallback((data) => {
    session.start(data)
    setUser(data.user)
    setStatus('authenticated')
    return data
  }, [])

  const login = useCallback(
    async (credentials) => startSession(await apiFetch('/auth/login/', { method: 'POST', body: credentials, auth: false })),
    [startSession],
  )

  /** Crée le compte. Aucune session : l'adresse e-mail doit d'abord être confirmée. */
  const register = useCallback(
    (payload) => apiFetch('/auth/register/', { method: 'POST', body: payload, auth: false }),
    [],
  )

  const registerInstitution = useCallback(
    (payload) => apiFetch('/auth/register-institution/', { method: 'POST', body: payload, auth: false }),
    [],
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

  /** Change le mot de passe : les autres appareils sont déconnectés, celui-ci reçoit une nouvelle session. */
  const changePassword = useCallback(
    async (payload) => startSession(await apiFetch('/auth/password/', { method: 'POST', body: payload })),
    [startSession],
  )

  // Connexion ou déconnexion dans un autre onglet : celui-ci suit, pour ne jamais mélanger deux comptes.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === SESSION_KEY && e.newValue !== e.oldValue) window.location.reload()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const logout = useCallback(() => {
    revokeSession()
    session.clear()
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo(
    () => ({ user, status, login, register, registerInstitution, acceptInvitation, loginWithGoogle, updateProfile, refreshUser, changePassword, logout }),
    [user, status, login, register, registerInstitution, acceptInvitation, loginWithGoogle, updateProfile, refreshUser, changePassword, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
