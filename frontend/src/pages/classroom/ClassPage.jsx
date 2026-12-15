import { School } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import ClassBanner from '../../components/classroom/ClassBanner'
import ClassworkTab from '../../components/classroom/ClassworkTab'
import GradebookTab from '../../components/classroom/GradebookTab'
import PeopleTab from '../../components/classroom/PeopleTab'
import StreamTab from '../../components/classroom/StreamTab'
import { EmptyState, ErrorState, PageSkeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { classTheme } from '../../lib/classTheme'
import { formatNumber } from '../../lib/format'

const tabs = [
  { id: 'flux', label: 'Flux' },
  { id: 'travaux', label: 'Travaux et cours' },
  { id: 'personnes', label: 'Personnes' },
  { id: 'notes', label: 'Notes' },
]

/** Une classe = une matière : flux d'annonces, travaux et cours, personnes et notes. */
export default function ClassPage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = tabs.some((t) => t.id === params.get('onglet')) ? params.get('onglet') : 'flux'
  const { data: cls, error, loading, reload } = useApi(`/classes/${id}/`)

  if (loading) return <PageSkeleton />
  if (error) {
    return error.status === 404 ? (
      <EmptyState
        icon={School}
        title="Classe introuvable"
        action={
          <Link to=".." relative="path" className="btn-primary">
            Mes classes
          </Link>
        }
      >
        Cette classe n’existe pas ou vous n’en faites pas partie.
      </EmptyState>
    ) : (
      <ErrorState error={error} onRetry={reload} />
    )
  }
  if (!cls) return null
  const theme = classTheme(cls.id)
  const teachers = cls.teachers.map((t) => t.name).join(', ')

  return (
    <div className="-mt-6 lg:-mt-7">
      {/* Onglets, à la manière d'une salle de classe */}
      <div className="sticky top-12 z-20 -mx-4 mb-6 border-b border-line bg-white/95 backdrop-blur sm:-mx-6 lg:-mx-8">
        <div role="tablist" aria-label={`Sections de ${cls.name}`} className="flex justify-start overflow-x-auto px-2 sm:justify-center">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setParams(t.id === 'flux' ? {} : { onglet: t.id }, { replace: true })}
              className={`relative shrink-0 px-5 py-4 text-sm font-semibold transition-colors ${
                tab === t.id ? '' : 'text-muted hover:bg-ink/[0.04] hover:text-forest-900'
              }`}
              style={tab === t.id ? { color: theme.base } : undefined}
            >
              {t.label}
              {tab === t.id && <span className="absolute inset-x-3 bottom-0 h-1 rounded-t-full" style={{ backgroundColor: theme.base }} />}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-5xl">
        {tab === 'flux' && (
          <>
            <ClassBanner id={cls.id} className="mb-6 rounded-xl">
              <div className="flex min-h-48 flex-col justify-end p-6 sm:min-h-56">
                <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{cls.name}</h1>
                <p className="mt-1 text-lg text-white/90">
                  {cls.semester} · {cls.program}
                </p>
                <p className="mt-2 text-sm text-white/80">
                  {teachers ? `Enseignant${cls.teachers.length > 1 ? 's' : ''} : ${teachers}` : 'Enseignant à venir'} · coefficient{' '}
                  {formatNumber(cls.coefficient)} · {cls.students_count} étudiant{cls.students_count > 1 ? 's' : ''}
                </p>
              </div>
            </ClassBanner>
            <StreamTab cls={cls} />
          </>
        )}
        {tab === 'travaux' && <ClassworkTab cls={cls} />}
        {tab === 'personnes' && <PeopleTab cls={cls} />}
        {tab === 'notes' && <GradebookTab cls={cls} />}
      </div>
    </div>
  )
}
