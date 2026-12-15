import { Navigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import CompleteProfileCard from '../../pages/student/CompleteProfileCard'
import EnrollmentStatus from './EnrollmentStatus'
import { PageHeader } from '../app/ui'

/**
 * Les cours, notes et diagnostic dépendent du semestre : on demande d'abord le parcours,
 * puis on attend que l'établissement valide l'inscription.
 */
export default function RequireProfile({ title, eyebrow, children }) {
  const { user } = useAuth()

  if (user.role !== 'student') {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <PageHeader eyebrow={eyebrow} title={title} />
        <p className="rounded-xl bg-white p-6 ring-1 ring-line">
          Cette page est réservée aux étudiants. Ton espace ({user.role === 'teacher' ? 'enseignant' : 'administrateur'})
          arrive prochainement.
        </p>
      </div>
    )
  }
  if (!user.student?.is_profile_complete) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        {title && <PageHeader eyebrow={eyebrow} title={title} />}
        <CompleteProfileCard />
      </div>
    )
  }
  if (!user.student.is_enrolled) {
    // Les sections sont verrouillées dans le menu ; un lien direct ramène simplement à l'accueil.
    if (title) return <Navigate to="/etudiant" replace />
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        {title && <PageHeader eyebrow={eyebrow} title={title} />}
        <EnrollmentStatus />
      </div>
    )
  }
  return children
}
