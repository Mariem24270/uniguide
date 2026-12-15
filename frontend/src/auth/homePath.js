/** Espace d'accueil de chaque rôle. */
export function homePathFor(user) {
  if (user?.role === 'teacher') return '/enseignant'
  if (user?.role === 'admin') return '/etablissement'
  if (user?.role === 'superadmin') return '/plateforme'
  return '/etudiant'
}
