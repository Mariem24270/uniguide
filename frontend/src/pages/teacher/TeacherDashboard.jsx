import { motion } from 'framer-motion'
import { AlertTriangle, BookOpen, CalendarClock, ClipboardPen, Users } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { Card, CardTitle, EmptyState, ErrorState, PageSkeleton, StatCard } from '../../components/app/ui'
import SubjectCard from '../../components/teacher/SubjectCard'
import { useApi } from '../../hooks/useApi'
import { formatDate } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'

const todayRaw = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
const today = todayRaw[0].toUpperCase() + todayRaw.slice(1)

function AssessmentList({ items, empty, accent }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>
  return (
    <ul className="space-y-2">
      {items.map((a) => (
        <li key={a.id}>
          <Link
            to={`/enseignant/evaluations/${a.id}`}
            className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-line transition hover:bg-forest-900/3"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{a.title}</p>
              <p className="text-xs text-muted">
                {a.subject} · {formatDate(a.date)}
              </p>
            </div>
            {accent(a)}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function TeacherDashboard() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useApi('/teacher/dashboard/')

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: easeOutExpo }}>
        <p className="text-[12px] font-medium text-subtle">{today}</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Suivi des classes</h1>
        <p className="mt-1 text-muted">Bonjour {user.first_name || 'professeur'} : voici où en sont vos étudiants et ce qu’il reste à noter.</p>
      </motion.header>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        data.subjects.length === 0 ? (
          <EmptyState icon={BookOpen} title="Aucune classe pour l’instant">
            L’administrateur de votre établissement doit vous affecter vos matières pour l’année en cours : chaque matière devient une
            classe.
          </EmptyState>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard index={0} icon={BookOpen} label="Matières" value={data.totals.subjects} />
              <StatCard index={1} icon={Users} label="Étudiants suivis" value={data.totals.students} />
              <StatCard index={2} icon={AlertTriangle} label="En difficulté" value={data.totals.at_risk} tone={data.totals.at_risk ? 'danger' : 'default'} />
              <StatCard index={3} icon={ClipboardPen} label="Évaluations à noter" value={data.totals.to_grade} tone={data.totals.to_grade ? 'warn' : 'default'} />
            </ul>

            <section>
              <h2 className="mb-3 font-display text-xl font-bold">Résultats par classe</h2>
              <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {data.subjects.map((s, i) => (
                  <SubjectCard key={s.id} subject={s} index={i} />
                ))}
              </ul>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardTitle icon={ClipboardPen}>Notes à saisir</CardTitle>
                <AssessmentList
                  items={data.to_grade}
                  empty="Toutes les évaluations passées sont notées."
                  accent={(a) => (
                    <span className="shrink-0 rounded-full bg-sun px-2.5 py-1 text-xs font-bold">
                      {a.graded}/{a.students}
                    </span>
                  )}
                />
              </Card>
              <Card>
                <CardTitle icon={CalendarClock}>Évaluations à venir</CardTitle>
                <AssessmentList
                  items={data.upcoming}
                  empty="Aucune évaluation programmée dans les 30 prochains jours."
                  accent={(a) => (
                    <span className="shrink-0 rounded-full bg-ink/5 px-2.5 py-1 text-xs font-bold">J-{a.days_left}</span>
                  )}
                />
              </Card>
            </div>
          </>
        )
      ) : null}
    </div>
  )
}
