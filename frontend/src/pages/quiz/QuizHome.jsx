import { AnimatePresence, motion } from 'framer-motion'
import { BookOpenCheck, FileText, KeyRound, ListChecks, Sparkles, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import Button from '../../components/app/AppButton'
import { Badge, Card, CardTitle, EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import FormAlert from '../../components/forms/FormAlert'
import SelectField from '../../components/forms/SelectField'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useConfirm } from '../../lib/confirm'
import { formatRelative, plural } from '../../lib/format'
import { useToast } from '../../lib/toast'
import { quizBase, scoreTone } from './quizUtils'

const difficulties = [
  { value: 'easy', label: 'Facile', hint: 'Définitions et notions clés' },
  { value: 'medium', label: 'Intermédiaire', hint: 'Compréhension et application' },
  { value: 'hard', label: 'Difficile', hint: 'Raisonnement et cas pratiques' },
]
const counts = [5, 10, 15]

const generatingSteps = ['Lecture des documents du cours…', 'Repérage des notions importantes…', 'Rédaction des questions…', 'Vérification des réponses…']

export default function QuizHome() {
  const { user } = useAuth()
  const base = quizBase(user)
  const { data, error, loading, reload } = useApi('/quizzes/')
  const isTeacher = user.role === 'teacher'

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="QCM" title="Entraîne-toi sur tes cours">
        {isTeacher
          ? 'Générez un QCM à partir des PDF de vos cours pour vérifier ce que vos étudiants y trouveront.'
          : 'Choisis un cours ou un chapitre : un QCM est rédigé à partir de ses documents, puis corrigé et expliqué.'}
      </PageHeader>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Generator data={data} base={base} />
          <History data={data} base={base} onChange={reload} />
        </div>
      ) : null}
    </div>
  )
}

function Generator({ data, base }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const preset = data.courses.find((c) => String(c.id) === params.get('cours'))
  const [course, setCourse] = useState(preset ? String(preset.id) : '')
  const [chapter, setChapter] = useState(params.get('chapitre') ?? '')
  const [difficulty, setDifficulty] = useState('medium')
  const [count, setCount] = useState(10)
  const [generating, setGenerating] = useState(false)
  const [formError, setFormError] = useState('')

  const selected = data.courses.find((c) => String(c.id) === course)
  const selectedChapter = selected?.chapters.find((ch) => String(ch.id) === chapter)
  const docs = selectedChapter ? selectedChapter.documents : selected?.documents ?? 0

  if (!data.available) {
    return (
      <Card>
        <CardTitle icon={KeyRound}>Générateur non configuré</CardTitle>
        <p className="text-[14px] leading-relaxed text-muted">
          La génération de QCM s’appuie sur un modèle d’IA (Claude, d’Anthropic) qui lit les PDF de tes cours. Il
          n’est pas encore activé sur ce serveur : l’administrateur doit renseigner la clé <code className="kbd">ANTHROPIC_API_KEY</code>{' '}
          dans le fichier <code className="kbd">backend/.env</code>, puis redémarrer le serveur.
        </p>
      </Card>
    )
  }

  if (data.courses.length === 0) {
    return (
      <EmptyState icon={BookOpenCheck} title="Aucun cours disponible">
        Les QCM sont rédigés à partir des PDF publiés dans tes cours. Dès qu’un cours sera publié, tu pourras t’entraîner.
      </EmptyState>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!course) return setFormError('Choisis un cours.')
    setGenerating(true)
    try {
      const quiz = await apiFetch('/quizzes/', {
        method: 'POST',
        body: { course: Number(course), chapter: chapter ? Number(chapter) : null, difficulty, count },
      })
      if (quiz.skipped_documents?.length) {
        toast({
          title: 'Certains documents n’ont pas été utilisés',
          description: `Trop volumineux : ${quiz.skipped_documents.join(', ')}. Choisis un chapitre pour les inclure.`,
        })
      }
      navigate(`${base}/${quiz.id}`)
    } catch (err) {
      setFormError(err.message)
      setGenerating(false)
    }
  }

  return (
    <Card className="relative overflow-hidden">
      <CardTitle icon={Sparkles}>Nouveau QCM</CardTitle>
      <AnimatePresence>{generating && <Generating />}</AnimatePresence>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormAlert>{formError}</FormAlert>
        <SelectField
          label="Cours"
          placeholder="Choisir un cours…"
          value={course}
          onChange={(e) => (setCourse(e.target.value), setChapter(''))}
          options={data.courses.map((c) => ({ value: String(c.id), label: `${c.subject} — ${c.title}` }))}
        />
        <SelectField
          label="Partie du cours"
          placeholder={selected ? `Tout le cours (${plural(selected.documents, 'PDF')})` : 'Choisis d’abord un cours'}
          value={chapter}
          disabled={!selected}
          onChange={(e) => setChapter(e.target.value)}
          options={(selected?.chapters ?? []).map((ch) => ({
            value: String(ch.id),
            label: `Chapitre ${ch.order} — ${ch.title}${ch.documents ? '' : ' (aucun PDF)'}`,
          }))}
        />
        {selected && docs === 0 && (
          <p className="rounded-lg bg-honey/40 px-3 py-2.5 text-[13px] text-ink">
            {selectedChapter ? 'Ce chapitre' : 'Ce cours'} n’a encore aucun PDF : le QCM ne pourrait pas s’appuyer sur le
            contenu réel du cours.
          </p>
        )}

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">Difficulté</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {difficulties.map((d) => (
              <label
                key={d.value}
                className={`cursor-pointer rounded-lg px-3 py-2.5 ring-1 transition ${
                  difficulty === d.value ? 'bg-sage ring-2 ring-brand' : 'bg-white ring-line hover:ring-line-strong'
                }`}
              >
                <input
                  type="radio"
                  name="difficulty"
                  value={d.value}
                  checked={difficulty === d.value}
                  onChange={() => setDifficulty(d.value)}
                  className="sr-only"
                />
                <span className="block text-[13.5px] font-medium text-ink">{d.label}</span>
                <span className="block text-[12px] text-muted">{d.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">Nombre de questions</legend>
          <div className="inline-flex rounded-lg bg-canvas p-1 ring-1 ring-line">
            {counts.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                aria-pressed={count === n}
                className={`tabular rounded-md px-4 py-1.5 text-[13px] transition ${
                  count === n ? 'bg-white font-medium text-ink shadow-xs ring-1 ring-line' : 'text-muted hover:text-ink'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[12.5px] text-subtle">
            {data.remaining_today > 0
              ? `${plural(data.remaining_today, 'génération restante', 'générations restantes')} aujourd’hui`
              : 'Limite quotidienne atteinte'}
          </p>
          <Button type="submit" icon={Sparkles} loading={generating} disabled={!course || docs === 0 || data.remaining_today === 0}>
            Générer le QCM
          </Button>
        </div>
      </form>
    </Card>
  )
}

function Generating() {
  const [step, setStep] = useState(0)
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-10 grid place-items-center bg-white/95 p-6 text-center backdrop-blur-[1px]"
      role="status"
    >
      <div>
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-sage">
          <Sparkles className="size-5 animate-pulse text-brand" />
        </div>
        <motion.p
          key={step}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          onAnimationComplete={() => setTimeout(() => setStep((s) => Math.min(s + 1, generatingSteps.length - 1)), 6000)}
          className="mt-4 text-[14px] font-medium text-ink"
        >
          {generatingSteps[step]}
        </motion.p>
        <p className="mt-1 text-[12.5px] text-muted">Cela prend généralement entre 20 et 60 secondes.</p>
        <div className="mx-auto mt-4 h-1 w-48 overflow-hidden rounded-full bg-canvas">
          <div className="shimmer h-full w-full" />
        </div>
      </div>
    </motion.div>
  )
}

function History({ data, base, onChange }) {
  const confirm = useConfirm()
  const { toast } = useToast()
  const remove = async (quiz) => {
    const ok = await confirm({
      title: 'Supprimer ce QCM ?',
      description: `« ${quiz.title} » et son résultat seront supprimés.`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await apiFetch(`/quizzes/${quiz.id}/`, { method: 'DELETE' })
      toast({ title: 'QCM supprimé' })
      onChange()
    } catch (err) {
      toast({ title: 'Suppression impossible', description: err.message, tone: 'error' })
    }
  }

  return (
    <Card>
      <CardTitle icon={ListChecks}>Mes QCM</CardTitle>
      {data.stats.completed > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-canvas px-3 py-2.5 ring-1 ring-line">
            <p className="text-[12px] text-muted">QCM terminés</p>
            <p className="tabular text-lg font-semibold text-ink">{data.stats.completed}</p>
          </div>
          <div className="rounded-lg bg-canvas px-3 py-2.5 ring-1 ring-line">
            <p className="text-[12px] text-muted">Réussite moyenne</p>
            <p className="tabular text-lg font-semibold text-ink">{data.stats.average} %</p>
          </div>
        </div>
      )}
      {data.quizzes.length === 0 ? (
        <EmptyState compact icon={Trophy} title="Aucun QCM pour l’instant">
          Tes QCM et leurs résultats apparaîtront ici.
        </EmptyState>
      ) : (
        <ul className="-mx-2 divide-y divide-line">
          {data.quizzes.map((q) => (
            <li key={q.id} className="group flex items-center gap-3 px-2 py-2.5">
              <Link to={`${base}/${q.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sage text-brand">
                  <FileText className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-ink group-hover:underline">{q.title}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {q.course.subject}
                    {q.chapter ? ` · ${q.chapter.title}` : ''} · {q.difficulty_label} · {formatRelative(q.created_at)}
                  </span>
                </span>
                {q.score == null ? (
                  <Badge tone="warn">À faire</Badge>
                ) : (
                  <Badge tone={scoreTone(q.score / q.total)}>
                    <span className="tabular">
                      {q.score}/{q.total}
                    </span>
                  </Badge>
                )}
              </Link>
              <button
                type="button"
                onClick={() => remove(q)}
                aria-label={`Supprimer ${q.title}`}
                className="icon-btn opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
