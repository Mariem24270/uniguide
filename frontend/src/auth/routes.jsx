import { Navigate, useLocation } from 'react-router'
import { homePathFor } from './homePath'
import { useAuth } from './useAuth'

function FullScreenSpinner() {
  return (
    <div role="status" aria-label="Chargement" className="grid min-h-svh place-items-center bg-forest-900">
      <span className="size-10 animate-spin rounded-full border-[3px] border-cream/15 border-t-sun" />
    </div>
  )
}

/**
 * Page réservée aux utilisateurs connectés, et éventuellement à certains rôles.
 * Un utilisateur d'un autre rôle est renvoyé vers son propre espace.
 */
export function RequireAuth({ children, roles }) {
  const { status, user } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullScreenSpinner />
  if (status === 'anonymous') return <Navigate to="/connexion" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user)} replace />
  return children
}

/** Page réservée aux visiteurs (connexion, inscription). */
export function GuestOnly({ children }) {
  const { status, user } = useAuth()
  if (status === 'loading') return <FullScreenSpinner />
  if (status === 'authenticated') return <Navigate to={homePathFor(user)} replace />
  return children
}
