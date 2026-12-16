import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { ErrorState, Skeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import QuizBuilder from './home/QuizBuilder'
import QuizHero from './home/QuizHero'
import QuizLibrary from './home/QuizLibrary'
import { QUIZ_BASE as base, quizState, quizSubjectTitle } from './quizUtils'

/** Page QCM : en-tête et résultats, atelier de création, puis bibliothèque personnelle. */
export default function QuizHome() {
  const builder = useRef(null)
  const { data, error, loading, reload } = useApi('/quizzes/')
  const running = data?.quizzes.find((q) => q.status === 'generating')

  const started = data?.quizzes.find((q) => quizState(q) === 'started')

  // Tant qu'un QCM est en cours de génération, la page se met à jour toute seule.
  useEffect(() => {
    if (!running) return
    const id = setInterval(reload, 4000)
    return () => clearInterval(id)
  }, [running, reload])

  const goToBuilder = () => {
    builder.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    builder.current?.querySelector('input:checked, input')?.focus({ preventScroll: true })
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 pb-10">
      <QuizHero stats={data?.stats} base={base} />
      {loading && !data ? (
        <HomeSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <>
          <div ref={builder} className="scroll-mt-16 space-y-5">
            {started && <ResumeBar quiz={started} to={`${base}/${started.id}`} />}
            <QuizBuilder data={data} base={base} running={running} />
          </div>
          <QuizLibrary quizzes={data.quizzes} base={base} onChange={reload} onCreate={goToBuilder} />
        </>
      ) : null}
    </div>
  )
}

/** Le QCM commencé le plus récent, à portée de main dès l'ouverture de la page. */
function ResumeBar({ quiz, to }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <Link
        to={to}
        className="group flex items-center gap-4 rounded-xl bg-honey/45 px-4 py-3 ring-1 ring-honey-600/20 transition-colors hover:bg-honey/70 sm:px-5"
      >
        <span className="min-w-0 flex-1 text-[13.5px] text-ink">
          <span className="font-medium">{quizSubjectTitle(quiz)}</span>
          <span className="text-ink/65">
            {' '}
            · {quiz.answered} sur {quiz.total} questions répondues
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[13.5px] font-medium text-brand">
          Reprendre <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    </motion.div>
  )
}

function HomeSkeleton() {
  return (
    <div className="space-y-10" aria-busy="true" aria-label="Chargement">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-[34rem] rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}
