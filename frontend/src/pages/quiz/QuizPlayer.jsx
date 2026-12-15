import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, FileText, RotateCcw, Sparkles, X, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import Button from '../../components/app/AppButton'
import { Badge, ErrorState, PageSkeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useConfirm } from '../../lib/confirm'
import { useToast } from '../../lib/toast'
import { quizBase, scoreTone } from './quizUtils'

const letters = ['A', 'B', 'C', 'D']

export default function QuizPlayer() {
  const { id } = useParams()
  const { user } = useAuth()
  const base = quizBase(user)
  const { data, error, loading, reload } = useApi(`/quizzes/${id}/`)
  const [result, setResult] = useState(null)
  const quiz = result ?? data

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={base} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Mes QCM
      </Link>
      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : quiz ? (
        <>
          <header>
            <p className="text-[12.5px] text-muted">
              {quiz.course.subject} · {quiz.chapter ? quiz.chapter.title : quiz.course.title}
            </p>
            <h1 className="mt-1 text-[1.6rem] font-semibold tracking-tight text-ink">{quiz.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge>{quiz.difficulty_label}</Badge>
              <Badge>{quiz.total} questions</Badge>
              {quiz.sources.map((s) => (
                <Badge key={s.id}>
                  <FileText className="size-3" /> {s.title}
                </Badge>
              ))}
            </div>
          </header>
          {quiz.submitted_at ? <Results quiz={quiz} base={base} /> : <Play quiz={quiz} onDone={setResult} />}
        </>
      ) : null}
    </div>
  )
}

function Play({ quiz, onDone }) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState(() => quiz.questions.map(() => null))
  const [sending, setSending] = useState(false)
  const confirm = useConfirm()
  const { toast } = useToast()
  const q = quiz.questions[index]
  const last = index === quiz.total - 1
  const answered = answers.filter((a) => a != null).length

  const choose = (i) => setAnswers((a) => a.map((v, k) => (k === index ? i : v)))

  const submit = async () => {
    const missing = quiz.total - answered
    if (missing && !(await confirm({
      title: 'Terminer le QCM ?',
      description: `${missing} question(s) sans réponse seront comptées comme fausses.`,
      confirmLabel: 'Terminer',
    }))) return
    setSending(true)
    try {
      onDone(await apiFetch(`/quizzes/${quiz.id}/submit/`, { method: 'POST', body: { answers } }))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      toast({ title: 'Envoi impossible', description: err.message, tone: 'error' })
      setSending(false)
    }
  }

  return (
    <section className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-line sm:p-7">
      <div className="flex items-center justify-between gap-4 text-[12.5px] text-muted">
        <span className="tabular">
          Question {index + 1} / {quiz.total}
        </span>
        <span className="tabular">{answered} répondue(s)</span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {quiz.questions.map((_, i) => (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            onClick={() => setIndex(i)}
            className={`h-1.5 flex-1 rounded-full transition ${
              i === index ? 'bg-brand' : answers[i] != null ? 'bg-sage-600/45' : 'bg-canvas ring-1 ring-inset ring-line'
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.18 }}
          className="mt-6"
        >
          {q.notion && <p className="text-[12px] font-medium uppercase tracking-wider text-sage-600">{q.notion}</p>}
          <h2 className="mt-1 text-[1.1rem] font-medium leading-snug text-ink">{q.question}</h2>
          <div className="mt-5 space-y-2" role="radiogroup" aria-label="Propositions">
            {q.choices.map((choice, i) => {
              const active = answers[index] === i
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => choose(i)}
                  className={`flex w-full items-start gap-3 rounded-lg px-4 py-3 text-left text-[14px] ring-1 transition ${
                    active ? 'bg-sage ring-2 ring-brand' : 'bg-white ring-line hover:bg-canvas hover:ring-line-strong'
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-md text-[12px] font-medium ${
                      active ? 'bg-brand text-white' : 'bg-canvas text-muted ring-1 ring-line'
                    }`}
                  >
                    {letters[i]}
                  </span>
                  <span className="pt-0.5 text-ink">{choice}</span>
                </button>
              )
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-7 flex items-center justify-between gap-3 border-t border-line pt-5">
        <Button variant="ghost" icon={ArrowLeft} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          Précédente
        </Button>
        {last ? (
          <Button icon={Check} loading={sending} onClick={submit}>
            Terminer et corriger
          </Button>
        ) : (
          <Button variant={answers[index] == null ? 'secondary' : 'primary'} onClick={() => setIndex((i) => i + 1)}>
            {answers[index] == null ? 'Passer' : 'Suivante'} <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </section>
  )
}

function Results({ quiz, base }) {
  const navigate = useNavigate()
  const ratio = quiz.total ? quiz.score / quiz.total : 0
  const percent = Math.round(ratio * 100)
  const tone = scoreTone(ratio)
  const message =
    ratio >= 0.8 ? 'Excellent, ces notions sont maîtrisées.' : ratio >= 0.5 ? 'Bon travail, quelques points à revoir.' : 'Reprends les notions ci-dessous, puis réessaie.'
  const toReview = [...new Set(quiz.questions.filter((q) => !q.correct && q.notion).map((q) => q.notion))]
  const ring = { brand: 'text-brand', warn: 'text-honey-600', danger: 'text-[#b4452f]' }[tone]

  return (
    <div className="space-y-4">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-5 rounded-xl bg-white p-6 shadow-xs ring-1 ring-line sm:flex-row sm:items-center"
      >
        <div className="relative grid size-24 shrink-0 place-items-center">
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="3" className="text-canvas" />
            <motion.circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              className={ring}
              strokeDasharray="97.4"
              initial={{ strokeDashoffset: 97.4 }}
              animate={{ strokeDashoffset: 97.4 * (1 - ratio) }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          </svg>
          <p className="tabular text-center leading-none">
            <span className="block text-2xl font-semibold text-ink">
              {quiz.score}/{quiz.total}
            </span>
            <span className="text-[11px] text-muted">{percent} %</span>
          </p>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{message}</h2>
          {toReview.length > 0 && (
            <p className="mt-1 text-[13.5px] text-muted">
              À revoir : <span className="text-ink">{toReview.join(', ')}</span>
            </p>
          )}
          <p className="mt-1 text-[12px] text-subtle">QCM d’entraînement : ce score n’est pas une note officielle.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              icon={RotateCcw}
              onClick={() => navigate(`${base}?cours=${quiz.course.id}${quiz.chapter ? `&chapitre=${quiz.chapter.id}` : ''}`)}
            >
              Nouveau QCM sur ce cours
            </Button>
            <Button variant="secondary" to={base}>
              Mes QCM
            </Button>
          </div>
        </div>
      </motion.section>

      <ol className="space-y-3">
        {quiz.questions.map((q, i) => (
          <li key={i} className="rounded-xl bg-white p-5 ring-1 ring-line">
            <div className="flex items-start gap-3">
              {q.correct ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-sage-600" aria-label="Juste" />
              ) : (
                <XCircle className="mt-0.5 size-5 shrink-0 text-[#b4452f]" aria-label="Faux" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-subtle">
                  Question {i + 1}
                  {q.notion ? ` · ${q.notion}` : ''}
                </p>
                <p className="mt-0.5 font-medium text-ink">{q.question}</p>
                <ul className="mt-3 space-y-1.5">
                  {q.choices.map((choice, k) => {
                    const isAnswer = k === q.answer
                    const isWrongPick = k === q.given && !isAnswer
                    return (
                      <li
                        key={k}
                        className={`flex items-start gap-2.5 rounded-md px-3 py-2 text-[13.5px] ${
                          isAnswer ? 'bg-sage text-ink' : isWrongPick ? 'bg-rose text-ink' : 'text-muted'
                        }`}
                      >
                        <span className="w-4 shrink-0 font-medium">{letters[k]}</span>
                        <span className="flex-1">{choice}</span>
                        {isAnswer && <Check className="mt-0.5 size-4 shrink-0 text-sage-600" />}
                        {isWrongPick && <X className="mt-0.5 size-4 shrink-0 text-[#b4452f]" />}
                      </li>
                    )
                  })}
                </ul>
                {q.given == null && <p className="mt-2 text-[12.5px] text-[#b4452f]">Sans réponse.</p>}
                {q.explanation && (
                  <p className="mt-3 flex gap-2 rounded-lg bg-canvas px-3 py-2.5 text-[13px] leading-relaxed text-ink ring-1 ring-line">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-honey-600" />
                    {q.explanation}
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-center text-[12px] text-subtle">Questions rédigées par IA à partir des documents du cours ({quiz.model}).</p>
    </div>
  )
}
