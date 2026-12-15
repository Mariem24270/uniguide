import { ClipboardList, FolderOpen, Users } from 'lucide-react'
import { Link } from 'react-router'
import { classLink } from '../../lib/classTheme'
import { formatDate } from '../../lib/format'
import Avatar from '../app/Avatar'
import ClassBanner from './ClassBanner'

/** Carte d'une classe sur la page d'accueil (bannière, enseignant, prochaine évaluation). */
export default function ClassCard({ cls }) {
  const teacher = cls.teachers[0]
  const href = classLink(cls.role, cls.id)
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl bg-white ring-1 ring-line transition-shadow ">
      <ClassBanner id={cls.id} className="min-h-28">
        <Link to={href} className="block px-4 pb-3 pt-4 pr-16">
          <h2 className="line-clamp-2 font-display text-lg font-bold leading-tight underline-offset-2 group-hover:underline">{cls.name}</h2>
          <p className="truncate text-sm text-white/85">{cls.semester} · {cls.program}</p>
          <p className="mt-1 truncate text-xs text-white/80">
            {cls.role === 'teacher'
              ? `${cls.students_count ?? 0} étudiant${cls.students_count > 1 ? 's' : ''}`
              : teacher?.name ?? 'Enseignant à venir'}
          </p>
        </Link>
      </ClassBanner>
      <div className="relative flex-1 px-4 pb-4 pt-5">
        {cls.role === 'student' && teacher && (
          <Avatar user={teacher} size="lg" className="absolute -top-7 right-4 ring-4 ring-white" />
        )}
        {cls.next_assessment ? (
          <div className="text-sm">
            <p className="text-xs font-semibold text-muted">Prochaine évaluation</p>
            <p className="mt-0.5 line-clamp-2 font-semibold">{cls.next_assessment.title}</p>
            <p className="text-xs text-muted">{formatDate(cls.next_assessment.date)}</p>
          </div>
        ) : (
          <p className="text-sm text-subtle">Aucune évaluation prévue.</p>
        )}
      </div>
      <div className="flex justify-end gap-1 border-t border-line px-2 py-1.5">
        <Link to={classLink(cls.role, cls.id, 'travaux')} className="icon-btn" title="Travaux et cours" aria-label={`Travaux et cours de ${cls.name}`}>
          <FolderOpen className="size-5" />
        </Link>
        <Link to={classLink(cls.role, cls.id, 'notes')} className="icon-btn" title="Notes" aria-label={`Notes de ${cls.name}`}>
          <ClipboardList className="size-5" />
        </Link>
        <Link to={classLink(cls.role, cls.id, 'personnes')} className="icon-btn" title="Personnes" aria-label={`Personnes de ${cls.name}`}>
          <Users className="size-5" />
        </Link>
      </div>
    </article>
  )
}
