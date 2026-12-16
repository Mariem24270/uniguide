import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  ListChecks,
  Quote,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import Button from '../../components/app/AppButton'
import { Badge, ErrorState, PageSkeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useConfirm } from '../../lib/confirm'
import { useToast } from '../../lib/toast'
import { difficultyLabel, QUIZ_BASE as base, scoreTone } from './quizUtils'

const letters = ['A', 'B', 'C', 'D']

export default function QuizPlayer() {
  const { id } = useParams()
  const { data, error, loading, reload } = useApi(`/quizzes/${id}/`)
  const [override, setOverride] = useState(null)
  const quiz = override?.id === Number(id) ? override : data

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={base} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Mes QCM
      </Link>
      {loading && !quiz ? (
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
              <Badge>{difficultyLabel(quiz)}</Badge>
              <Badge>{quiz.kind_label}</Badge>
              <Badge>{quiz.status === 'ready' ? quiz.total : quiz.requested} questions</Badge>
              {quiz.sources.map((s) => (
                <Badge key={s.id}>
                  <FileText className="size-3" /> {s.title}
                </Badge>
              ))}
            </div>
          </header>
          {quiz.status === 'generating' ? (
            <Generating quiz={quiz} onUpdate={setOverride} />
          ) : quiz.status === 'failed' ? (
            <Failed quiz={quiz} base={base} />
          ) : (
            <>
              {quiz.warning && (
                <p className="flex items-start gap-2 rounded-lg bg-honey/40 px-3.5 py-2.5 text-[13px] text-ink ring-1 ring-honey-600/20">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-honey-600" /> {quiz.warning}
                </p>
              )}
              {quiz.submitted_at ? (
                <Results key={quiz.id} quiz={quiz} base={base} />
              ) : (
                <Play key={quiz.id} quiz={quiz} onDone={setOverride} />
              )}
            </>
          )}
        </>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ Génération en cours */

const steps = [
  'Lecture du texte des supports du cours…',
  'Repérage des notions, définitions et explications…',
  'Rédaction des questions et des distracteurs…',
  'Vérification : chaque réponse doit figurer dans le cours…',
]

function Generating({ quiz, onUpdate }) {
  const [elapsed, setElapsed] = useState(0)
  const [current, setCurrent] = useState(quiz)

  useEffect(() => {
    const started = Date.now()
    const tick = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    const poll = setInterval(async () => {
      try {
        const next = await apiFetch(`/quizzes/${quiz.id}/`)
        setCurrent(next)
        if (next.status !== 'generating') onUpdate(next)
      } catch {
        // Réseau momentanément indisponible : on réessaie au prochain passage.
      }
    }, 2500)
    return () => {
      clearInterval(tick)
      clearInterval(poll)
    }
  }, [quiz.id, onUpdate])

  const ratio = current.requested ? current.progress / current.requested : 0
  const step = Math.min(steps.length - 1, current.progress > 0 ? 2 + (ratio > 0.6 ? 1 : 0) : Math.floor(elapsed / 12))
  const minutes = Math.floor(elapsed / 60)

  return (
    <section className="relative overflow-hidden rounded-xl bg-white p-7 text-center shadow-xs ring-1 ring-line sm:p-10" role="status">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 mx-auto size-72 rounded-full bg-[radial-gradient(circle,rgba(246,231,168,0.6),transparent_65%)]" />
      <div className="relative">
        <div className="relative mx-auto grid size-16 place-items-center">
          <motion.span
            className="absolute inset-0 rounded-2xl bg-sage"
            animate={{ scale: [1, 1.12, 1], opacity: [0.9, 0.5, 0.9] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <Sparkles className="relative size-6 text-brand" />
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mt-5 text-[15px] font-medium text-ink"
          >
            {steps[step]}
          </motion.p>
        </AnimatePresence>
        <p className="mt-1 text-[13px] text-muted">
          L’IA analyse le contenu réel de ton cours. Sur un modèle open source local, cela peut prendre quelques minutes.
        </p>

        <div className="mx-auto mt-6 max-w-sm">
          <div className="h-2 overflow-hidden rounded-full bg-canvas ring-1 ring-inset ring-line">
            {current.progress > 0 ? (
              <motion.div
                className="h-full rounded-full bg-brand"
                initial={false}
                animate={{ width: `${Math.max(6, ratio * 100)}%` }}
                transition={{ duration: 0.6 }}
              />
            ) : (
              <div className="shimmer h-full w-full" />
            )}
          </div>
          <div className="tabular mt-2 flex justify-between text-[12px] text-muted">
            <span>
              {current.progress} / {current.requested} questions validées
            </span>
            <span>
              {minutes > 0 ? `${minutes} min ` : ''}
              {String(elapsed % 60).padStart(2, '0')} s
            </span>
          </div>
        </div>
        <p className="mt-5 text-[12px] text-subtle">Tu peux quitter cette page : le QCM t’attendra dans « Mes QCM ».</p>
      </div>
    </section>
  )
}

function Failed({ quiz, base }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [retrying, setRetrying] = useState(false)

  const retry = async () => {
    setRetrying(true)
    try {
      const next = await apiFetch('/quizzes/', {
        method: 'POST',
        body: {
          course: quiz.course.id,
          chapter: quiz.chapter?.id ?? null,
          difficulty: quiz.difficulty,
          kind: quiz.kind,
          count: quiz.requested,
          engine: 'ai',
        },
      })
      navigate(`${base}/${next.id}`)
    } catch (err) {
      toast({ title: 'Impossible de relancer', description: err.message, tone: 'error' })
      setRetrying(false)
    }
  }

  return (
    <section className="rounded-xl bg-white p-6 shadow-xs ring-1 ring-line sm:p-8">
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-rose text-danger">
          <AlertTriangle className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold text-ink">Le QCM n’a pas pu être généré</h2>
          <p className="mt-1 text-[14px] leading-relaxed text-muted">{quiz.error}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button icon={RotateCcw} loading={retrying} onClick={retry}>
              Réessayer
            </Button>
            <Button
              variant="secondary"
              to={`${base}?cours=${quiz.course.id}${quiz.chapter ? `&chapitre=${quiz.chapter.id}` : ''}`}
            >
              Changer les réglages
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Répondre */

const isAnswered = (a) => (Array.isArray(a) ? a.length > 0 : a != null)

function Play({ quiz, onDone }) {
  // Reprend les réponses enregistrées, à la première question encore sans réponse.
  const [answers, setAnswers] = useState(() =>
    quiz.questions.map((q, i) => (q.multiple ? (quiz.draft?.[i] ?? []) : (quiz.draft?.[i]?.[0] ?? null))),
  )
  const [index, setIndex] = useState(() => Math.max(answers.findIndex((a) => !isAnswered(a)), 0))
  const [saved, setSaved] = useState(answers.some(isAnswered) ? 'saved' : '')
  const queue = useRef(Promise.resolve())
  const [sending, setSending] = useState(false)
  const confirm = useConfirm()
  const { toast } = useToast()
  const q = quiz.questions[index]
  const last = index === quiz.total - 1
  const answered = answers.filter(isAnswered).length

  const choose = (i) => {
    const toggle = (v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i].sort())
    const next = answers.map((v, k) => (k !== index ? v : q.multiple ? toggle(v) : i))
    setAnswers(next)
    // Enregistrements l'un après l'autre : le dernier choix est toujours celui qui reste.
    queue.current = queue.current
      .then(() => apiFetch(`/quizzes/${quiz.id}/draft/`, { method: 'PUT', body: { answers: next } }))
      .then(
        () => setSaved('saved'),
        () => setSaved('error'),
      )
  }

  const submit = async () => {
    const missing = quiz.total - answered
    if (
      missing &&
      !(await confirm({
        title: 'Terminer le QCM ?',
        description:
          missing > 1
            ? `${missing} questions sont sans réponse : elles seront comptées comme fausses.`
            : 'Une question est sans réponse : elle sera comptée comme fausse.',
        confirmLabel: 'Terminer et corriger',
        cancelLabel: 'Continuer à répondre',
        icon: ListChecks,
      }))
    )
      return
    setSending(true)
    try {
      onDone(await apiFetch(`/quizzes/${quiz.id}/submit/`, { method: 'POST', body: { answers } }))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      toast({ title: 'Envoi impossible', description: err.message, tone: 'error' })
      setSending(false)
    }
  }

  const current = answers[index]

  return (
    <section className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-line sm:p-7">
      <div className="flex items-center justify-between gap-4 text-[12.5px] text-muted">
        <span className="tabular">
          Question {index + 1} / {quiz.total}
        </span>
        <span className="flex items-center gap-3">
          {saved === 'saved' && (
            <span className="inline-flex items-center gap-1 text-sage-600">
              <Check className="size-3.5" /> Enregistré
            </span>
          )}
          {saved === 'error' && <span className="text-danger">Non enregistré</span>}
          <span className="tabular">
            {answered}/{quiz.total}
          </span>
        </span>
      </div>
      <div className="mt-2 flex gap-1">
        {quiz.questions.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Aller à la question ${i + 1}`}
            aria-current={i === index ? 'step' : undefined}
            className={`h-1.5 flex-1 rounded-full transition ${
              i === index ? 'bg-brand' : isAnswered(answers[i]) ? 'bg-sage-600/45' : 'bg-canvas ring-1 ring-inset ring-line'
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
          <h2 className="mt-1 whitespace-pre-line text-[1.1rem] font-medium leading-snug text-ink">{q.question}</h2>
          {q.multiple && (
            <p className="mt-1.5 text-[12.5px] text-honey-600">Plusieurs réponses possibles : coche toutes les bonnes.</p>
          )}
          <div className="mt-5 space-y-2" role={q.multiple ? 'group' : 'radiogroup'} aria-label="Propositions">
            {q.choices.map((choice, i) => {
              const active = q.multiple ? current.includes(i) : current === i
              return (
                <button
                  key={i}
                  type="button"
                  role={q.multiple ? 'checkbox' : 'radio'}
                  aria-checked={active}
                  onClick={() => choose(i)}
                  className={`flex w-full items-start gap-3 rounded-lg px-4 py-3 text-left text-[14px] ring-1 transition ${
                    active ? 'bg-sage ring-2 ring-brand' : 'bg-white ring-line hover:bg-canvas hover:ring-line-strong'
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center text-[12px] font-medium ${
                      q.multiple ? 'rounded-md' : 'rounded-full'
                    } ${active ? 'bg-brand text-white' : 'bg-canvas text-muted ring-1 ring-line'}`}
                  >
                    {q.multiple && active ? <Check className="size-3.5" /> : letters[i]}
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
          <Button variant={isAnswered(current) ? 'primary' : 'secondary'} onClick={() => setIndex((i) => i + 1)}>
            {isAnswered(current) ? 'Suivante' : 'Passer'} <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Résultats */

function Results({ quiz, base }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [restarting, setRestarting] = useState(false)
  const retake = async () => {
    setRestarting(true)
    try {
      const next = await apiFetch(`/quizzes/${quiz.id}/retake/`, { method: 'POST' })
      navigate(`${base}/${next.id}`)
      window.scrollTo({ top: 0 })
    } catch (err) {
      toast({ title: 'Impossible de recommencer', description: err.message, tone: 'error' })
      setRestarting(false)
    }
  }
  const ratio = quiz.total ? quiz.score / quiz.total : 0
  const percent = Math.round(ratio * 100)
  const tone = scoreTone(ratio)
  const message =
    ratio >= 0.8
      ? 'Excellent, ces notions sont maîtrisées.'
      : ratio >= 0.5
        ? 'Bon travail, quelques points à revoir.'
        : 'Reprends les points du cours ci-dessous, puis réessaie.'
  const ring = { brand: 'text-brand', warn: 'text-honey-600', danger: 'text-[#b4452f]' }[tone]
  const review = quiz.review ?? []
  const courseLink = `/etudiant/cours/${quiz.course.id}`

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
          <p className="mt-1 text-[12px] text-subtle">QCM d’entraînement : ce score n’est pas une note officielle.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button icon={RotateCcw} loading={restarting} onClick={retake}>
              Recommencer ce QCM
            </Button>
            <Button
              variant="secondary"
              icon={Sparkles}
              onClick={() => navigate(`${base}?cours=${quiz.course.id}${quiz.chapter ? `&chapitre=${quiz.chapter.id}` : ''}`)}
            >
              Nouveau QCM sur ce cours
            </Button>
            <Button variant="secondary" icon={BookOpen} to={courseLink}>
              Revoir le cours
            </Button>
          </div>
        </div>
      </motion.section>

      {review.length > 0 && (
        <section className="rounded-xl bg-white p-5 ring-1 ring-line">
          <h2 className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
            <BookOpen className="size-4 text-brand" /> Points du cours à réviser
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {review.map((r) => (
              <li key={r.notion} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                <span className="text-[13.5px] font-medium text-ink">{r.notion}</span>
                <span className="text-[12.5px] text-muted">
                  {r.pages.length > 0 && `${r.pages.map((p) => `${p.document}, p. ${p.page}`).join(' · ')} — `}
                  question{r.questions.length > 1 ? 's' : ''} {r.questions.join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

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
                  {q.multiple ? ' · choix multiples' : ''}
                </p>
                <p className="mt-0.5 whitespace-pre-line font-medium text-ink">{q.question}</p>
                <ul className="mt-3 space-y-1.5">
                  {q.choices.map((choice, k) => {
                    const isAnswer = q.answers.includes(k)
                    const picked = q.given.includes(k)
                    return (
                      <li
                        key={k}
                        className={`flex items-start gap-2.5 rounded-md px-3 py-2 text-[13.5px] ${
                          isAnswer ? 'bg-sage text-ink' : picked ? 'bg-rose text-ink' : 'text-muted'
                        }`}
                      >
                        <span className="w-4 shrink-0 font-medium">{letters[k]}</span>
                        <span className="flex-1">{choice}</span>
                        {picked && <span className="text-[11.5px] text-muted">ta réponse</span>}
                        {isAnswer && <Check className="mt-0.5 size-4 shrink-0 text-sage-600" />}
                        {picked && !isAnswer && <X className="mt-0.5 size-4 shrink-0 text-[#b4452f]" />}
                      </li>
                    )
                  })}
                </ul>
                {q.given.length === 0 && <p className="mt-2 text-[12.5px] text-[#b4452f]">Sans réponse.</p>}
                {q.explanation && (
                  <p className="mt-3 flex gap-2 rounded-lg bg-canvas px-3 py-2.5 text-[13px] leading-relaxed text-ink ring-1 ring-line">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-honey-600" />
                    {q.explanation}
                  </p>
                )}
                {q.passage && (
                  <blockquote className="mt-2 flex gap-2 rounded-lg px-3 py-2 text-[12.5px] leading-relaxed text-muted ring-1 ring-line">
                    <Quote className="mt-0.5 size-3.5 shrink-0 text-subtle" />
                    <span>
                      « {q.passage} »
                      {q.document && (
                        <span className="mt-0.5 block text-[11.5px] text-subtle">
                          {q.document}
                          {q.page ? `, page ${q.page}` : ''}
                        </span>
                      )}
                    </span>
                  </blockquote>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-center text-[12px] text-subtle">
        {quiz.model === 'gratuit'
          ? 'QCM sans IA : questions de l’enseignant et questions tirées du texte des documents du cours.'
          : `Questions générées par l’IA (${quiz.model}) à partir du texte des supports du cours ; chaque question est rattachée à un passage du cours.`}
      </p>
    </div>
  )
}
