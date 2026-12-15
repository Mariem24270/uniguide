import { Mail } from 'lucide-react'
import { useApi } from '../../hooks/useApi'
import { classTheme } from '../../lib/classTheme'
import { plural } from '../../lib/format'
import Avatar from '../app/Avatar'
import { ErrorState, Skeleton } from '../app/ui'

function Section({ title, color, aside, children }) {
  return (
    <section>
      <h2 className="flex items-baseline justify-between border-b pb-3 font-display text-2xl font-bold" style={{ color, borderColor: color }}>
        {title}
        {aside && <span className="text-sm font-medium" style={{ color }}>{aside}</span>}
      </h2>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  )
}

function Person({ person, showContact }) {
  return (
    <li className="flex items-center gap-4 px-2 py-3">
      <Avatar user={person} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{person.name}</p>
        {showContact && (person.matricule || person.email) && (
          <p className="truncate text-xs text-muted">{[person.matricule, person.email].filter(Boolean).join(' · ')}</p>
        )}
      </div>
      {showContact && person.email && (
        <a href={`mailto:${person.email}`} className="icon-btn" aria-label={`Écrire à ${person.name}`} title="Envoyer un e-mail">
          <Mail className="size-4.5" />
        </a>
      )}
    </li>
  )
}

export default function PeopleTab({ cls }) {
  const { data, error, loading, reload } = useApi(`/classes/${cls.id}/people/`)
  const color = classTheme(cls.id).base
  if (loading) return <Skeleton className="mx-auto h-72 max-w-3xl" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  const teacher = cls.role === 'teacher'
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <Section title="Enseignants" color={color}>
        {data.teachers.length === 0 ? (
          <li className="px-2 py-4 text-sm text-muted">Aucun enseignant affecté pour l’instant.</li>
        ) : (
          data.teachers.map((t) => <Person key={t.id} person={t} showContact />)
        )}
      </Section>
      <Section title="Étudiants" color={color} aside={plural(data.students.length, 'étudiant')}>
        {data.students.length === 0 ? (
          <li className="px-2 py-4 text-sm text-muted">
            Les étudiants inscrits en {cls.semester} · {cls.program} apparaîtront ici.
          </li>
        ) : (
          data.students.map((s) => <Person key={s.id} person={s} showContact={teacher} />)
        )}
      </Section>
    </div>
  )
}
