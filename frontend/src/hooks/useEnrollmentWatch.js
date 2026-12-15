import { useEffect, useRef } from 'react'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../lib/toast'

const INTERVAL = 20_000

/**
 * Tant que l'inscription d'un étudiant est en attente, on revérifie discrètement son statut
 * (toutes les 20 s et au retour sur l'onglet). Dès la validation, tout l'espace se déverrouille
 * sans recharger la page ni cliquer nulle part.
 */
export function useEnrollmentWatch() {
  const { user, refreshUser } = useAuth()
  const { toast } = useToast()
  const pending = user?.role === 'student' && user.student?.is_profile_complete && !user.student?.is_enrolled
  const wasPending = useRef(pending)

  useEffect(() => {
    if (wasPending.current && !pending && user?.student?.is_enrolled) {
      toast({
        title: 'Inscription validée',
        description: 'Tout ton espace est maintenant accessible : classes, cours, notes et outils.',
        tone: 'success',
      })
    }
    wasPending.current = pending
  }, [pending, user, toast])

  useEffect(() => {
    if (!pending) return
    const check = () => document.visibilityState === 'visible' && refreshUser().catch(() => {})
    const timer = setInterval(check, INTERVAL)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', check)
    }
  }, [pending, refreshUser])

  return Boolean(user?.student?.is_enrolled)
}
