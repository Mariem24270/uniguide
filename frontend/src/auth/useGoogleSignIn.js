import { useState } from 'react'
import { useNavigate } from 'react-router'
import { GoogleSignInError } from './google'
import { homePathFor } from './homePath'
import { useAuth } from './useAuth'

/**
 * Lance la connexion Google puis redirige vers l'espace correspondant au rôle.
 * Le backend crée le compte s'il n'existe pas, ou récupère le compte existant.
 */
export function useGoogleSignIn() {
  const { loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const signIn = async () => {
    setError('')
    setLoading(true)
    try {
      const { created, user } = await loginWithGoogle()
      navigate(homePathFor(user), { replace: true, state: { welcome: created ? 'new' : 'back' } })
    } catch (err) {
      // Fermer la fenêtre Google n'est pas une erreur à afficher.
      if (!(err instanceof GoogleSignInError && err.code === 'cancelled')) setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return { signIn, loading, error }
}
