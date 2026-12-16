import { BookOpenCheck, Cpu, FileText, Library, ListChecks, Sparkles, Trash2, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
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
  { value: 'medium', label: 'Moyen', hint: 'Compréhension et application' },
  { value: 'hard', label: 'Difficile', hint: 'Raisonnement et cas pratiques' },
]
const presets = [5, 10, 15, 20]
const kinds = [
  { value: 'single', label: 'Choix unique', hint: 'Une seule bonne réponse' },
  { value: 'multiple', label: 'Choix multiples', hint: 'Plusieurs bonnes réponses' },
]

export default function QuizHome() {
  const { user } = useAuth()
  const base = quizBase(user)
  const { data, error, loading, reload } = useApi('/quizzes/')
  const isTeacher = user.role === 'teacher'
  const running = data?.quizzes.some((q) => q.status === 'generating')

  // Tant qu'un QCM est en cours de génération, l'historique se met à jour tout seul.
  useEffect(() => {
    if (!running) return
    const id = setInterval(reload, 4000)
    return () => clearInterval(id)
  }, [running, reload])

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        eyebrow="QCM"
        title={isTeacher ? 'QCM de vos cours' : 'Entraîne-toi sur tes cours'}
        actions={
          isTeacher && (
            <Button variant="secondary" icon={Library} to="/enseignant/qcm/banque">
              Banque de questions
            </Button>
          )
        }
      >
        {isTeacher
          ? 'Rédigez vos questions dans la banque, puis testez le QCM que vos étudiants obtiendront.'
          : 'Choisis un cours ou un chapitre : tu obtiens un QCM tiré de ce cours, corrigé et expliqué.'}
      </PageHeader>

      {loading && !data ? (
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
  const preset = data.courses.find((c) => String(c.id) === params.get('cours'))
  const [course, setCourse] = useState(preset ? String(preset.id) : '')
  const [chapter, setChapter] = useState(params.get('chapitre') ?? '')
  const [difficulty, setDifficulty] = useState('medium')
  const [count, setCount] = useState(10)
  const [custom, setCustom] = useState(false)
  const [kind, setKind] = useState('single')
  const [generating, setGenerating] = useState(false)
  const [formError, setFormError] = useState('')
  const [engine, setEngine] = useState(data.ai.available ? 'ai' : 'free')
  const free = engine === 'free'
  const max = data.max_questions

  const selected = data.courses.find((c) => String(c.id) === course)
  const selectedChapter = selected?.chapters.find((ch) => String(ch.id) === chapter)
  const docs = selectedChapter ? selectedChapter.documents : selected?.documents ?? 0
  const bank = selectedChapter ? selectedChapter.bank : selected?.bank ?? 0
  const noContent = Boolean(selected) && (free ? docs + bank === 0 : docs === 0)
  const blocked = !free && data.remaining_today === 0
  const badCount = !Number.isInteger(count) || count < 3 || count > max

  if (data.courses.length === 0) {
    return (
      <EmptyState icon={BookOpenCheck} title="Aucun cours disponible">
        Les QCM sont générés à partir des cours publiés par tes enseignants. Dès qu’un cours sera publié, tu pourras
        t’entraîner.
      </EmptyState>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!course) return setFormError('Choisis un cours.')
    if (badCount) return setFormError(`Choisis entre 3 et ${max} questions.`)
    setGenerating(true)
    try {
      const quiz = await apiFetch('/quizzes/', {
        method: 'POST',
        body: {
          course: Number(course),
          chapter: chapter ? Number(chapter) : null,
          difficulty,
          count,
          kind: free ? 'single' : kind,
          engine,
        },
      })
      navigate(`${base}/${quiz.id}`)
    } catch (err) {
      setFormError(err.message)
      setGenerating(false)
    }
  }

  const choiceCard = (active, disabled) =>
    `rounded-lg px-3 py-2.5 ring-1 transition ${
      disabled
        ? 'cursor-not-allowed bg-canvas opacity-60 ring-line'
        : active
          ? 'cursor-pointer bg-sage ring-2 ring-brand'
          : 'cursor-pointer bg-white ring-line hover:ring-line-strong'
    }`

  return (
    <Card className="relative overflow-hidden">
      <CardTitle icon={Sparkles}>Nouveau QCM</CardTitle>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormAlert>{formError}</FormAlert>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">Moteur</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              {
                value: 'ai',
                icon: Cpu,
                label: 'Intelligence artificielle',
                hint: data.ai.available ? `${data.ai.label} · lit le cours et rédige` : data.ai.reason,
                disabled: !data.ai.available,
              },
              { value: 'free', icon: Library, label: 'Sans IA (instantané)', hint: 'Banque de l’enseignant + texte du cours' },
            ].map((m) => (
              <label key={m.value} className={`flex items-start gap-2.5 ${choiceCard(engine === m.value, m.disabled)}`}>
                <input
                  type="radio"
                  name="engine"
                  value={m.value}
                  checked={engine === m.value}
                  disabled={m.disabled}
                  onChange={() => setEngine(m.value)}
                  className="sr-only"
                />
                <m.icon className="mt-0.5 size-4 shrink-0 text-brand" />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium text-ink">{m.label}</span>
                  <span className="block text-[12px] text-muted">{m.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <SelectField
          label="Cours"
          placeholder="Choisir un cours…"
          value={course}
          onChange={(e) => (setCourse(e.target.value), setChapter(''))}
          options={data.courses.map((c) => ({ value: String(c.id), label: `${c.subject} — ${c.title}` }))}
        />
        <SelectField
          label="Partie du cours"
          placeholder={selected ? `Tout le cours (${plural(selected.documents, 'support')})` : 'Choisis d’abord un cours'}
          value={chapter}
          disabled={!selected}
          onChange={(e) => setChapter(e.target.value)}
          options={(selected?.chapters ?? []).map((ch) => ({
            value: String(ch.id),
            label: `Chapitre ${ch.order} — ${ch.title}${ch.documents || ch.bank ? '' : ' (vide)'}`,
          }))}
        />
        {selected && (
          <p className="-mt-2 text-[12.5px] text-muted">
            {plural(docs, 'support PDF', 'supports PDF')}
            {free && ` · ${plural(bank, 'question de l’enseignant', 'questions de l’enseignant')}`}
          </p>
        )}
        {noContent && (
          <p className="rounded-lg bg-honey/40 px-3 py-2.5 text-[13px] text-ink">
            {selectedChapter ? 'Ce chapitre' : 'Ce cours'} n’a encore {free ? 'ni support ni question dans la banque' : 'aucun support PDF'} :
            l’IA ne pourrait pas s’appuyer sur le contenu réel du cours.
          </p>
        )}

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">Nombre de questions</legend>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-canvas p-1 ring-1 ring-line">
              {[...presets, 'perso'].map((n) => {
                const active = n === 'perso' ? custom : !custom && count === n
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => (n === 'perso' ? setCustom(true) : (setCustom(false), setCount(n)))}
                    aria-pressed={active}
                    className={`tabular rounded-md px-3.5 py-1.5 text-[13px] transition ${
                      active ? 'bg-white font-medium text-ink shadow-xs ring-1 ring-line' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {n === 'perso' ? 'Personnalisé' : n}
                  </button>
                )
              })}
            </div>
            {custom && (
              <label className="inline-flex items-center gap-2 text-[13px] text-muted">
                <input
                  type="number"
                  min={3}
                  max={max}
                  value={Number.isNaN(count) ? '' : count}
                  onChange={(e) => setCount(e.target.value === '' ? NaN : Number(e.target.value))}
                  autoFocus
                  aria-invalid={badCount}
                  className={`tabular h-9 w-20 rounded-lg bg-white px-3 text-[13.5px] text-ink outline-none ring-1 focus:ring-2 ${
                    badCount ? 'ring-danger/50 focus:ring-danger/40' : 'ring-line focus:ring-brand/30'
                  }`}
                />
                de 3 à {max}
              </label>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-ink">Difficulté</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {difficulties.map((d) => (
              <label key={d.value} className={choiceCard(difficulty === d.value)}>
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
          <legend className="mb-2 text-[13px] font-medium text-ink">Type de questions</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {kinds.map((k) => {
              const disabled = free && k.value === 'multiple'
              return (
                <label key={k.value} className={choiceCard((free ? 'single' : kind) === k.value, disabled)}>
                  <input
                    type="radio"
                    name="kind"
                    value={k.value}
                    checked={(free ? 'single' : kind) === k.value}
                    disabled={disabled}
                    onChange={() => setKind(k.value)}
                    className="sr-only"
                  />
                  <span className="block text-[13.5px] font-medium text-ink">{k.label}</span>
                  <span className="block text-[12px] text-muted">{disabled ? 'Disponible avec l’IA' : k.hint}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[12.5px] text-subtle">
            {free
              ? 'Illimité et instantané'
              : data.remaining_today > 0
                ? `${plural(data.remaining_today, 'génération IA restante', 'générations IA restantes')} aujourd’hui`
                : 'Limite IA du jour atteinte : passe en mode sans IA'}
          </p>
          <Button type="submit" icon={Sparkles} loading={generating} disabled={!course || noContent || blocked || badCount}>
            {free ? 'Générer le QCM' : 'Générer mon QCM avec l’IA'}
          </Button>
        </div>
      </form>
    </Card>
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
                    {q.chapter ? ` · ${q.chapter.title}` : ''} · {q.difficulty_label} · {q.kind_label} ·{' '}
                    {formatRelative(q.created_at)}
                  </span>
                </span>
                {q.status === 'generating' ? (
                  <Badge tone="brand">
                    <span className="tabular">
                      Génération… {q.progress}/{q.requested}
                    </span>
                  </Badge>
                ) : q.status === 'failed' ? (
                  <Badge tone="danger">Échec</Badge>
                ) : q.score == null ? (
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
