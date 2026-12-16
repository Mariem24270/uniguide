import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, BookOpenCheck, LoaderCircle, Sparkles, Zap } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import Segmented from '../../../components/app/Segmented'
import { EmptyState } from '../../../components/app/ui'
import { apiFetch } from '../../../lib/api'
import { plural } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'
import { difficulties, kinds } from '../quizUtils'
import CountSlider from './CountSlider'
import EngineCards from './EngineCards'
import SourcePicker from './SourcePicker'

const MIN = 3

/** Atelier de création : trois décisions à gauche, le QCM qui se compose à droite. */
export default function QuizBuilder({ data, base, running }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // Liens « Générer un QCM » depuis un cours ou un résultat : ?cours=…&chapitre=…
  const linked = data.courses.find((c) => String(c.id) === params.get('cours'))
  const only = data.courses.length === 1 ? data.courses[0] : null
  const [courseId, setCourseId] = useState((linked ?? only)?.id ?? null)
  const [chapterId, setChapterId] = useState(
    linked?.chapters.find((ch) => String(ch.id) === params.get('chapitre'))?.id ?? null,
  )
  const [chosenEngine, setEngine] = useState('ai')
  const [difficulty, setDifficulty] = useState('medium')
  const [chosenKind, setKind] = useState('single')
  const [count, setCount] = useState(10)
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')

  // Si l'IA s'arrête, la page bascule d'elle-même sur le mode sans IA.
  const engine = data.ai.available ? chosenEngine : 'free'
  const free = engine === 'free'
  const kind = free ? 'single' : chosenKind
  const course = data.courses.find((c) => c.id === courseId)
  const chapter = course?.chapters.find((ch) => ch.id === chapterId)
  const source = chapter ?? course

  if (data.courses.length === 0) {
    return (
      <EmptyState icon={BookOpenCheck} title="Aucun cours disponible">
        Les QCM sont créés à partir des cours publiés par tes enseignants. Dès qu’un cours sera publié, tu pourras t’entraîner.
      </EmptyState>
    )
  }

  let blocker = null
  if (!course) blocker = 'Choisis un cours pour commencer.'
  else if (source.documents + (free ? source.bank : 0) === 0)
    blocker = `${chapter ? 'Ce chapitre' : 'Ce cours'} ne contient encore ${free ? 'ni support ni question' : 'aucun support à lire'}.`
  else if (!free && running) blocker = 'Un QCM est déjà en cours de génération.'
  else if (!free && data.remaining_today === 0) blocker = 'Limite du jour atteinte avec l’IA. Le mode sans IA reste illimité.'

  const submit = async (e) => {
    e.preventDefault()
    if (blocker || sending) return
    setFormError('')
    setSending(true)
    try {
      const quiz = await apiFetch('/quizzes/', {
        method: 'POST',
        body: { course: course.id, chapter: chapter?.id ?? null, difficulty, count, kind, engine },
      })
      navigate(`${base}/${quiz.id}`)
    } catch (err) {
      setFormError(err.message)
      setSending(false)
    }
  }

  return (
    <motion.form
      onSubmit={submit}
      noValidate
      aria-label="Nouveau QCM"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08, duration: 0.55, ease: easeOutExpo }}
      className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]"
    >
      <div className="divide-y divide-line rounded-2xl bg-white shadow-sm ring-1 ring-line">
        <Step title="Choisis ta méthode">
          <EngineCards value={engine} onChange={setEngine} ai={data.ai} />
        </Step>
        <Step title="Que veux-tu travailler ?">
          <SourcePicker
            courses={data.courses}
            course={courseId}
            chapter={chapterId}
            onCourse={(id) => {
              if (id !== courseId) setChapterId(null)
              setCourseId(id)
            }}
            onChapter={setChapterId}
            free={free}
          />
        </Step>
        <Step title="Règle ta séance">
          <div className="space-y-7">
            <CountSlider
              value={count}
              onChange={setCount}
              min={MIN}
              max={data.max_questions}
              marks={[5, 10, 15, 20, data.max_questions].filter((n, i, all) => n <= data.max_questions && all.indexOf(n) === i)}
            />
            <div className="grid grid-cols-1 gap-x-6 gap-y-6 xl:grid-cols-2">
              <Segmented
                legend="Niveau de difficulté"
                name="difficulty"
                value={difficulty}
                onChange={setDifficulty}
                options={difficulties.map((d, i) => ({ ...d, level: i + 1 }))}
              />
              <Segmented
                legend="Type de réponses"
                name="kind"
                value={kind}
                onChange={setKind}
                options={kinds.map((k) =>
                  free && k.value === 'multiple'
                    ? { ...k, disabled: true }
                    : { ...k, hint: free ? 'Les choix multiples demandent l’IA' : k.hint },
                )}
              />
            </div>
          </div>
        </Step>
      </div>

      <Summary
        {...{ course, chapter, count, free, blocker, sending, formError }}
        difficulty={difficulties.find((d) => d.value === difficulty).label}
        kind={kinds.find((k) => k.value === kind).label}
        remaining={data.remaining_today}
        runningLink={!free && running ? `${base}/${running.id}` : null}
      />
    </motion.form>
  )
}

function Step({ title, children }) {
  return (
    <section className="p-5 sm:p-7">
      <h2 className="mb-4 text-[17px] font-semibold tracking-tight text-ink">{title}</h2>
      {children}
    </section>
  )
}

/** Valeur qui glisse doucement quand elle change. */
function Swap({ children, id }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={id ?? children}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.22, ease: easeOutExpo }}
        className="inline-block"
      >
        {children}
      </motion.span>
    </AnimatePresence>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-[13px] text-cream/60">{label}</dt>
      <dd className="text-right text-[13.5px] font-medium text-white">
        <Swap>{value}</Swap>
      </dd>
    </div>
  )
}

function Summary({ course, chapter, count, difficulty, kind, free, remaining, blocker, runningLink, sending, formError }) {
  const Icon = free ? Zap : Sparkles
  return (
    <aside className="rounded-2xl bg-brand p-6 text-white shadow-pop lg:sticky lg:top-16" aria-label="Récapitulatif">
      <p className="flex items-baseline gap-2.5">
        <span className="tabular text-[3.5rem] font-medium leading-none text-sun">
          <Swap>{count}</Swap>
        </span>
        <span className="text-[15px] text-cream/75">questions</span>
      </p>

      <div className="mt-5 min-h-[3.25rem]" aria-live="polite">
        {course ? (
          <Swap id={`${course.id}-${chapter?.id ?? ''}`}>
            <span className="block text-[15px] font-medium leading-snug">{chapter?.title ?? course.title}</span>
            <span className="mt-1 block text-[13px] text-cream/60">
              {course.subject} · {chapter ? `chapitre ${chapter.order}` : 'tout le cours'}
            </span>
          </Swap>
        ) : (
          <p className="rounded-lg border border-dashed border-cream/25 px-3 py-3 text-[13px] text-cream/65">
            Ton cours apparaîtra ici.
          </p>
        )}
      </div>

      <dl className="mt-4 divide-y divide-cream/12 border-y border-cream/12">
        <Row label="Niveau" value={difficulty} />
        <Row label="Réponses" value={kind} />
        <Row label="Méthode" value={free ? 'Sans IA' : 'IA, d’après le cours'} />
      </dl>

      {formError && (
        <p role="alert" className="mt-4 rounded-lg bg-rose px-3 py-2.5 text-[13px] text-danger">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={Boolean(blocker) || sending}
        aria-busy={sending || undefined}
        className="group mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sun text-[14.5px] font-semibold text-forest-900 transition duration-200 hover:bg-[#f7e594] active:translate-y-px disabled:cursor-not-allowed disabled:bg-cream/12 disabled:text-cream/50"
      >
        {sending ? <LoaderCircle className="size-4.5 animate-spin" /> : <Icon className="size-4.5" />}
        {sending ? 'Préparation…' : free ? 'Générer le QCM' : 'Générer mon QCM avec l’IA'}
      </button>
      <p className="mt-3 text-center text-[12.5px] leading-relaxed text-cream/65">
        {runningLink ? (
          <Link to={runningLink} className="inline-flex items-center gap-1.5 font-medium text-sun hover:underline">
            Voir le QCM en cours de génération <ArrowRight className="size-3.5" />
          </Link>
        ) : (
          (blocker ??
          (free
            ? 'Prêt immédiatement, sans limite.'
            : `${plural(remaining, 'génération IA restante', 'générations IA restantes')} aujourd’hui.`))
        )}
      </p>
    </aside>
  )
}
