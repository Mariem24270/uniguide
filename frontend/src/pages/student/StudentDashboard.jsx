import { motion } from 'framer-motion'
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  FileText,
  ListChecks,
  ScanSearch,
  Target,
  TrendingUp,
} from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import RequireProfile from '../../components/student/RequireProfile'
import {
  Card,
  CardTitle,
  EmptyState,
  ErrorState,
  PageSkeleton,
  ScoreBar,
  StatusBadge,
  TrendIcon,
} from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { formatDate, formatNumber, formatRelative, formatShortDate, plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'

const todayRaw = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
const today = todayRaw[0].toUpperCase() + todayRaw.slice(1)

const rise = (i = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.05 + i * 0.06, duration: 0.6, ease: easeOutExpo },
})

function SeeAll({ to, children = 'Tout voir' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-bold text-forest-600 hover:text-forest-900">
      {children} <ArrowUpRight className="size-4" />
    </Link>
  )
}

function AverageCard({ diagnosis }) {
  const sufficient = diagnosis.data_sufficient
  return (
    <motion.section
      {...rise(0)}
      className="relative flex flex-col justify-center overflow-hidden rounded-xl bg-brand p-6 text-white shadow-sm sm:p-7 lg:col-span-2"
    >
      <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-sun/10" aria-hidden="true" />
      <p className="text-[11.5px] font-medium uppercase tracking-wider text-cream/55">Moyenne générale du semestre</p>
      {sufficient ? (
        <p className="mt-3 tabular text-6xl font-medium tracking-tight text-sun">
          {formatNumber(diagnosis.general_average)}
          <span className="text-2xl text-cream/50">/20</span>
        </p>
      ) : (
        <p className="mt-3 font-display text-3xl font-bold text-cream">Pas encore assez de notes</p>
      )}
      <p className="mt-3 max-w-lg text-sm text-cream/75">{diagnosis.message}</p>
      <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold">
        <span className="rounded-full bg-cream/10 px-3 py-1">{plural(diagnosis.total_grades, 'note')}</span>
        <span className="rounded-full bg-cream/10 px-3 py-1">
          {diagnosis.subjects_evaluated}/{diagnosis.subjects_total} matières évaluées
        </span>
        <Link to="/etudiant/diagnostic" className="inline-flex items-center gap-1 rounded-full bg-sun px-3 py-1 text-forest-900">
          Voir le diagnostic <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </motion.section>
  )
}

function Priorities({ items, sufficient }) {
  return (
    <motion.div {...rise(1)}>
      <Card className="h-full">
        <CardTitle icon={Target}>À travailler en priorité</CardTitle>
        {!sufficient ? (
          <p className="text-sm text-muted">
            Le diagnostic s’affinera dès que tu auras au moins 3 notes. Nous préférons ne rien conclure trop tôt.
          </p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">Aucune matière en difficulté. Continue sur ce rythme.</p>
        ) : (
          <ol className="space-y-3">
            {items.map((s, i) => (
              <li key={s.id} className="rounded-lg bg-white p-3 ring-1 ring-line border-l-2 border-l-honey-600">
                <div className="flex items-center gap-2">
                  <span className="tabular text-xs text-subtle">{i + 1}</span>
                  <p className="font-display font-bold">{s.name}</p>
                  <TrendIcon trend={s.trend} />
                  <span className="tabular ml-auto font-medium">{formatNumber(s.average)}</span>
                </div>
                <p className="mt-1 text-xs text-muted">{s.factors.find((f) => f.startsWith('Chapitre')) ?? s.factors[0]}</p>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </motion.div>
  )
}

function SubjectsOverview({ subjects }) {
  return (
    <Card>
      <CardTitle icon={ScanSearch} action={<SeeAll to="/etudiant/notes">Mes notes</SeeAll>}>
        Mes matières
      </CardTitle>
      <ul className="space-y-4">
        {subjects.map((s) => (
          <li key={s.id}>
            <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="font-bold">{s.name}</span>
              <span className="text-xs text-subtle">coef. {formatNumber(s.coefficient)}</span>
              <span className="ml-auto flex items-center gap-2">
                <StatusBadge status={s.status} />
                <span className="tabular w-12 text-right font-medium">{formatNumber(s.average)}</span>
              </span>
            </div>
            <ScoreBar value={s.average} status={s.status} />
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Upcoming({ items }) {
  return (
    <Card>
      <CardTitle icon={CalendarClock}>Évaluations à venir</CardTitle>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Aucune évaluation programmée.</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-3">
              <span
                className={`grid w-14 shrink-0 place-items-center rounded-xl py-1.5 text-center font-display leading-none ${
                  a.days_left <= 7 ? 'bg-coral' : 'bg-ink/5'
                }`}
              >
                <span className="text-lg font-bold">{a.days_left}</span>
                <span className="text-[0.6rem] font-bold uppercase">{a.days_left > 1 ? 'jours' : 'jour'}</span>
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{a.title}</p>
                <p className="text-xs text-muted">
                  {a.subject} · {formatDate(a.date)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function RecentGrades({ grades }) {
  return (
    <Card>
      <CardTitle icon={ClipboardList} action={<SeeAll to="/etudiant/notes" />}>
        Dernières notes
      </CardTitle>
      {grades.length === 0 ? (
        <p className="text-sm text-muted">Aucune note publiée pour l’instant.</p>
      ) : (
        <ul className="divide-y divide-line">
          {grades.map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{g.assessment.title}</p>
                <p className="text-xs text-muted">
                  {g.subject.name} · {formatShortDate(g.assessment.date)}
                </p>
              </div>
              <span
                className={`rounded-xl px-2.5 py-1 font-display text-sm font-bold ${
                  g.on_20 < 10 ? 'bg-coral/60' : g.on_20 < 12 ? 'bg-sun/70' : 'bg-mint/70'
                }`}
              >
                {formatNumber(g.score)}/{formatNumber(g.max_score)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function RecentCourses({ courses }) {
  return (
    <Card>
      <CardTitle icon={BookOpen} action={<SeeAll to="/etudiant/classes" />}>
        Cours récents
      </CardTitle>
      {courses.length === 0 ? (
        <p className="text-sm text-muted">Aucun cours publié pour ton semestre.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {courses.map((c) => (
            <li key={c.id}>
              <Link
                to={`/etudiant/cours/${c.id}`}
                className="group flex h-full flex-col rounded-xl bg-canvas p-4 ring-1 ring-line transition hover:shadow-sm hover:ring-line-strong"
              >
                <span className="text-xs font-bold text-forest-600">{c.subject.name}</span>
                <span className="mt-1 font-display font-bold leading-snug">{c.title}</span>
                <span className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-muted">
                  <FileText className="size-3.5" /> {plural(c.documents_count, 'document')} · {formatRelative(c.publication_date)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Séances de révision du jour (planning) : la première chose à faire en ouvrant UniGuide. */
function TodayPlan() {
  const { data } = useApi('/coach/planning/')
  const today = data?.sessions.filter((s) => s.date === data.today) ?? []
  const done = today.filter((s) => s.done).length
  return (
    <Card>
      <CardTitle
        icon={CalendarCheck}
        action={
          <Link to="/etudiant/planning" className="text-[12.5px] font-medium text-brand hover:underline">
            Tout le planning
          </Link>
        }
      >
        Aujourd’hui
      </CardTitle>
      {!data ? (
        <div className="space-y-2">
          <div className="shimmer h-10 rounded-lg" />
          <div className="shimmer h-10 rounded-lg" />
        </div>
      ) : today.length === 0 ? (
        <p className="text-[13.5px] text-muted">Pas de séance prévue aujourd’hui : profites-en pour te reposer.</p>
      ) : (
        <>
          <p className="mb-2 text-[12.5px] text-muted">
            {done === today.length ? 'Tout est fait pour aujourd’hui, bravo !' : `${done}/${today.length} séance(s) faite(s)`}
          </p>
          <ul className="space-y-1.5">
            {today.map((s) => (
              <li key={s.id}>
                <Link
                  to="/etudiant/planning"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 ring-1 ring-line transition hover:bg-canvas ${s.done ? 'opacity-55' : ''}`}
                >
                  <span className={`size-2 shrink-0 rounded-full ${s.done ? 'bg-sage-600' : s.kind === 'exam' ? 'bg-danger' : 'bg-honey-600'}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13.5px] font-medium text-ink ${s.done ? 'line-through' : ''}`}>
                      {s.subject.name} · {s.kind_label}
                    </span>
                    <span className="block truncate text-[12px] text-muted">{s.reason}</span>
                  </span>
                  <span className="tabular text-[12px] text-subtle">{s.minutes} min</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

const tools = [
  { icon: Bot, label: 'Poser une question sur un cours', hint: 'Assistant IA', to: '/etudiant/assistant' },
  { icon: ListChecks, label: 'M’entraîner avec un QCM', hint: 'Corrigé et expliqué', to: '/etudiant/qcm' },
  { icon: TrendingUp, label: 'Voir ma progression', hint: 'Notes, QCM, régularité', to: '/etudiant/progression' },
]

export default function StudentDashboard() {
  const { user } = useAuth()
  const location = useLocation()
  const ready = user.role === 'student' && user.student?.is_enrolled
  const { data, error, loading, reload } = useApi(ready ? '/student/dashboard/' : null)
  const greeting = location.state?.welcome === 'new' ? 'Bienvenue sur UniGuide' : 'Bonjour'

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <motion.header {...rise(0)}>
        <p className="text-[12px] font-medium text-subtle">{today}</p>
        <h1 className="mt-2 font-display text-[1.65rem] font-semibold tracking-tight">
          {greeting}
          {user.first_name ? `, ${user.first_name}` : ''}.
        </h1>
        {user.student?.semester_name && (
          <p className="mt-1 text-muted">
            {user.student.program_name} · {user.student.semester_name} · {user.student.institution?.name}
          </p>
        )}
      </motion.header>

      <RequireProfile>
        {loading ? (
          <PageSkeleton />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : data ? (
          <>
            <div className="grid gap-4 lg:grid-cols-3">
              <AverageCard diagnosis={data.diagnosis} />
              <Priorities items={data.priorities} sufficient={data.diagnosis.data_sufficient} />
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <TodayPlan />
              <ul className="grid content-start gap-3">
                {tools.map(({ icon: Icon, label, hint, to }) => (
                  <li key={to}>
                    <Link to={to} className="group flex items-center gap-3 rounded-xl bg-white p-3.5 ring-1 ring-line transition hover:shadow-sm hover:ring-line-strong">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sage">
                        <Icon className="size-4 text-brand" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium text-ink">{label}</span>
                        <span className="block text-[12px] text-muted">{hint}</span>
                      </span>
                      <ArrowUpRight className="ml-auto size-4 text-subtle transition group-hover:text-ink" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {data.subjects.length === 0 ? (
              <EmptyState icon={BookOpen} title="Aucune matière pour ton semestre">
                Ton établissement n’a pas encore publié les matières de ce semestre.
              </EmptyState>
            ) : (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <SubjectsOverview subjects={data.subjects} />
                <Upcoming items={data.upcoming_assessments} />
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <RecentGrades grades={data.recent_grades} />
              <RecentCourses courses={data.recent_courses} />
            </div>
          </>
        ) : null}
      </RequireProfile>
    </div>
  )
}
