import { motion } from 'framer-motion'
import { BookOpen, Bot, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import Button from '../../components/app/AppButton'
import { EmptyState, ErrorState, Skeleton } from '../../components/app/ui'
import RequireProfile from '../../components/student/RequireProfile'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'
import { useToast } from '../../lib/toast'
import AveragePanel from './home/AveragePanel'
import FocusPanel from './home/FocusPanel'
import { Deadlines, LatestCourses, LatestGrades } from './home/SideLists'
import SubjectsPanel from './home/SubjectsPanel'
import WeekPlan from './home/WeekPlan'
import { formatMinutes, inDays } from './sessions'

const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

const rise = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.55, ease: easeOutExpo },
})

/** La journée en une phrase, à partir du planning et des évaluations réelles. */
function briefing(sessions, exam) {
  const left = sessions.filter((s) => !s.done)
  const minutes = left.reduce((t, s) => t + s.minutes, 0)
  const parts = []
  if (left.length) parts.push(`${plural(left.length, 'séance')} aujourd’hui, ${formatMinutes(minutes)} en tout.`)
  else if (sessions.length) parts.push('Tes séances du jour sont terminées.')
  if (exam) parts.push(`Prochaine évaluation ${inDays(exam.days_left)}, en ${exam.subject}.`)
  return parts.join(' ')
}

/** Accueil étudiant : quoi faire maintenant, la semaine, puis où j'en suis. */
export default function StudentDashboard() {
  const { user } = useAuth()
  const location = useLocation()
  const { toast } = useToast()
  const ready = user.role === 'student' && user.student?.is_enrolled
  const { data, error, loading, reload } = useApi(ready ? '/student/dashboard/' : null)
  const planning = useApi(ready ? '/coach/planning/' : null)
  const progress = useApi(ready ? '/coach/progress/' : null)
  const [edited, setEdited] = useState(null)
  const plan = edited ?? planning.data
  const todaySessions = plan?.sessions.filter((s) => s.date === plan.today) ?? []
  const exams = data?.upcoming_assessments ?? []
  const greeting = location.state?.welcome === 'new' ? 'Bienvenue sur UniGuide' : 'Bonjour'
  const summary = data && !planning.loading ? briefing(todaySessions, exams[0]) : ''

  const toggle = async (session) => {
    const set = (done) =>
      setEdited((p) => ({ ...(p ?? plan), sessions: (p ?? plan).sessions.map((s) => (s.id === session.id ? { ...s, done } : s)) }))
    set(!session.done)
    try {
      await apiFetch(`/coach/sessions/${session.id}/`, { method: 'PATCH', body: { done: !session.done } })
    } catch (err) {
      set(session.done)
      toast({ title: 'Action impossible', description: err.message, tone: 'error' })
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-10">
      <motion.header {...rise(0)} className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-2">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-display text-[2rem] font-semibold leading-[1.08] text-ink sm:text-[2.6rem]">
            {greeting}
            {user.first_name ? `, ${user.first_name}` : ''}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            <span className="text-ink first-letter:uppercase inline-block">{today}.</span> {summary}
          </p>
        </div>
        {ready && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Bot} to="/etudiant/assistant">
              Assistant IA
            </Button>
            <Button variant="secondary" icon={ListChecks} to="/etudiant/qcm">
              Nouveau QCM
            </Button>
          </div>
        )}
      </motion.header>

      <RequireProfile>
        {loading || (planning.loading && !error) ? (
          <HomeSkeleton />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : data ? (
          <>
            <motion.div {...rise(1)} className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
              <FocusPanel todaySessions={todaySessions} priorities={data.priorities} exams={exams} onToggle={toggle} />
              <AveragePanel diagnosis={data.diagnosis} progress={progress.data} />
            </motion.div>

            {planning.error ? (
              <ErrorState error={planning.error} onRetry={planning.reload} />
            ) : (
              plan?.sessions.length + exams.length > 0 && (
                <motion.div {...rise(2)}>
                  <WeekPlan
                    plan={plan}
                    exams={exams}
                    subjectId={(name) => data.subjects.find((s) => s.name === name)?.id}
                    onToggle={toggle}
                  />
                </motion.div>
              )
            )}

            {data.subjects.length === 0 ? (
              <EmptyState icon={BookOpen} title="Aucune matière pour ton semestre">
                Ton établissement n’a pas encore publié les matières de ce semestre.
              </EmptyState>
            ) : (
              <motion.div {...rise(3)} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
                <SubjectsPanel subjects={data.subjects} priorities={data.priorities} />
                <div className="space-y-5">
                  <Deadlines exams={exams} />
                  <LatestGrades grades={data.recent_grades} />
                </div>
              </motion.div>
            )}

            <LatestCourses courses={data.recent_courses} />
          </>
        ) : null}
      </RequireProfile>
    </div>
  )
}

function HomeSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Chargement">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-84 rounded-2xl" />
        <Skeleton className="h-84 rounded-2xl" />
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}
