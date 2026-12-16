import { CheckCircle2, Library, PencilLine, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import Button from '../../components/app/AppButton'
import Dialog from '../../components/app/Dialog'
import { Badge, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Skeleton } from '../../components/app/ui'
import FormAlert from '../../components/forms/FormAlert'
import SelectField from '../../components/forms/SelectField'
import TextAreaField from '../../components/forms/TextAreaField'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useConfirm } from '../../lib/confirm'
import { plural } from '../../lib/format'
import { useToast } from '../../lib/toast'

const letters = ['A', 'B', 'C', 'D']

/** Banque de questions de l'enseignant : la base gratuite et fiable des QCM de ses étudiants. */
export default function QuestionBank() {
  const courses = useApi('/quizzes/')
  const [params, setParams] = useSearchParams()
  const list = courses.data?.courses ?? []
  const courseId = params.get('cours') ?? (list[0] ? String(list[0].id) : '')
  const course = list.find((c) => String(c.id) === courseId)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader eyebrow="QCM" title="Banque de questions">
        Vos questions alimentent les QCM gratuits de vos étudiants, en priorité sur les questions tirées automatiquement
        du texte du cours. Les étudiants ne voient jamais la banque ni les réponses avant d’avoir répondu.
      </PageHeader>

      {courses.loading ? (
        <PageSkeleton />
      ) : courses.error ? (
        <ErrorState error={courses.error} onRetry={courses.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={Library} title="Aucun cours">
          Créez d’abord un cours dans une de vos classes.
        </EmptyState>
      ) : (
        <>
          <SelectField
            label="Cours"
            className="max-w-md"
            value={courseId}
            onChange={(e) => setParams({ cours: e.target.value }, { replace: true })}
            options={list.map((c) => ({ value: String(c.id), label: `${c.subject} — ${c.title}` }))}
          />
          {course && <CourseBank key={course.id} course={course} onCountChange={courses.reload} />}
        </>
      )}
    </div>
  )
}

function CourseBank({ course, onCountChange }) {
  const { data, error, loading, reload } = useApi(`/quizzes/bank/?course=${course.id}`)
  const [editing, setEditing] = useState(null) // null = fermé, {} = nouvelle question
  const confirm = useConfirm()
  const { toast } = useToast()

  const refresh = () => {
    reload()
    onCountChange()
  }

  const remove = async (q) => {
    const ok = await confirm({
      title: 'Supprimer cette question ?',
      description: 'Elle ne sera plus proposée dans les prochains QCM. Les QCM déjà faits ne changent pas.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await apiFetch(`/quizzes/bank/${q.id}/`, { method: 'DELETE' })
      toast({ title: 'Question supprimée' })
      refresh()
    } catch (err) {
      toast({ title: 'Suppression impossible', description: err.message, tone: 'error' })
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />
  if (loading && !data) return <Skeleton className="h-64" />

  const groups = [
    ...course.chapters.map((ch) => ({ key: ch.id, title: `Chapitre ${ch.order} — ${ch.title}`, items: data.filter((q) => q.chapter === ch.id) })),
    { key: 'none', title: 'Tout le cours (sans chapitre)', items: data.filter((q) => !q.chapter) },
  ].filter((g) => g.items.length)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted">{plural(data.length, 'question')} dans ce cours</p>
        <Button icon={Plus} onClick={() => setEditing({})}>
          Nouvelle question
        </Button>
      </div>

      {data.length === 0 ? (
        <EmptyState icon={Library} title="La banque de ce cours est vide">
          Ajoutez quelques questions par chapitre : elles seront proposées en priorité à vos étudiants. Sans elles, les
          QCM gratuits sont tirés uniquement du texte des PDF.
        </EmptyState>
      ) : (
        groups.map((g) => (
          <Card key={g.key} className="p-0">
            <h2 className="border-b border-line px-5 py-3 text-[13.5px] font-medium text-ink">
              {g.title} <span className="tabular ml-1 text-subtle">{g.items.length}</span>
            </h2>
            <ol className="divide-y divide-line">
              {g.items.map((q) => (
                <li key={q.id} className="group flex gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line text-[14px] font-medium text-ink">{q.question}</p>
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {q.choices.map((c, i) => (
                        <li
                          key={i}
                          className={`flex items-start gap-2 rounded-md px-2.5 py-1.5 text-[13px] ${
                            i === q.answer ? 'bg-sage font-medium text-brand' : 'bg-canvas text-muted'
                          }`}
                        >
                          <span className="font-mono text-[11.5px]">{letters[i]}</span>
                          <span className="min-w-0 flex-1">{c}</span>
                          {i === q.answer && <CheckCircle2 className="size-3.5 shrink-0" />}
                        </li>
                      ))}
                    </ul>
                    {q.explanation && <p className="mt-2 text-[12.5px] text-muted">{q.explanation}</p>}
                  </div>
                  <div className="flex shrink-0 items-start gap-1 opacity-70 transition group-hover:opacity-100">
                    <button type="button" onClick={() => setEditing(q)} aria-label="Modifier" className="icon-btn">
                      <PencilLine className="size-4" />
                    </button>
                    <button type="button" onClick={() => remove(q)} aria-label="Supprimer" className="icon-btn">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        ))
      )}

      {editing && (
        <QuestionDialog
          course={course}
          question={editing}
          onClose={() => setEditing(null)}
          onSaved={(again) => {
            refresh()
            setEditing(again ? {} : null)
          }}
        />
      )}
    </div>
  )
}

function QuestionDialog({ course, question, onClose, onSaved }) {
  const isNew = !question.id
  const { toast } = useToast()
  const [chapter, setChapter] = useState(question.chapter ? String(question.chapter) : '')
  const [text, setText] = useState(question.question ?? '')
  const [choices, setChoices] = useState(() => {
    const c = [...(question.choices ?? [])]
    while (c.length < 4) c.push('')
    return c
  })
  const [answer, setAnswer] = useState(question.answer ?? 0)
  const [explanation, setExplanation] = useState(question.explanation ?? '')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async (again) => {
    setErrors({})
    setFormError('')
    const filled = choices.map((c, i) => ({ c: c.trim(), i })).filter((x) => x.c)
    const local = {}
    if (!text.trim()) local.question = 'Écrivez la question.'
    if (filled.length < 2) local.choices = 'Donnez au moins 2 propositions.'
    else if (!filled.some((x) => x.i === answer)) local.choices = 'La bonne réponse cochée est vide.'
    if (Object.keys(local).length) return setErrors(local)

    setSaving(true)
    const body = {
      course: course.id,
      chapter: chapter ? Number(chapter) : null,
      question: text.trim(),
      choices: filled.map((x) => x.c),
      answer: filled.findIndex((x) => x.i === answer),
      explanation: explanation.trim(),
    }
    try {
      await apiFetch(isNew ? '/quizzes/bank/' : `/quizzes/bank/${question.id}/`, {
        method: isNew ? 'POST' : 'PATCH',
        body,
      })
      toast({ title: isNew ? 'Question ajoutée' : 'Question modifiée', tone: 'success' })
      onSaved(again)
    } catch (err) {
      const fields = Object.entries(err.fieldErrors ?? {}).filter(([k]) => k !== 'non_field_errors')
      setErrors(Object.fromEntries(fields.map(([k, v]) => [k, [].concat(v)[0]])))
      setFormError(fields.length ? '' : err.message)
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title={isNew ? 'Nouvelle question' : 'Modifier la question'} size="max-w-xl">
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          save(false)
        }}
      >
        <FormAlert>{formError}</FormAlert>
        <SelectField
          label="Chapitre"
          placeholder="Tout le cours"
          value={chapter}
          onChange={(e) => setChapter(e.target.value)}
          options={course.chapters.map((ch) => ({ value: String(ch.id), label: `Chapitre ${ch.order} — ${ch.title}` }))}
          error={errors.chapter}
        />
        <TextAreaField
          label="Question"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          error={errors.question}
          autoFocus
        />
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink">
            Propositions <span className="font-normal text-muted">· cochez la bonne réponse</span>
          </legend>
          <div className="space-y-2">
            {choices.map((c, i) => (
              <label
                key={i}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 ring-1 transition ${
                  answer === i ? 'bg-sage ring-brand/40' : 'bg-white ring-line'
                }`}
              >
                <input
                  type="radio"
                  name="answer"
                  checked={answer === i}
                  onChange={() => setAnswer(i)}
                  aria-label={`Proposition ${letters[i]} est la bonne réponse`}
                  className="size-4 accent-[#1c4a35]"
                />
                <span className="w-4 font-mono text-[12px] text-subtle">{letters[i]}</span>
                <input
                  value={c}
                  onChange={(e) => setChoices((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
                  placeholder={i < 2 ? 'Proposition' : 'Proposition (facultative)'}
                  className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-subtle"
                />
              </label>
            ))}
          </div>
          {(errors.choices || errors.answer) && (
            <p className="mt-1.5 text-[12.5px] text-danger">{errors.choices || errors.answer}</p>
          )}
        </fieldset>
        <TextAreaField
          label="Explication (facultative)"
          hint="Affichée à l’étudiant après correction."
          rows={2}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
        />
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          {isNew && (
            <Button variant="secondary" onClick={() => save(true)} disabled={saving}>
              Enregistrer et ajouter une autre
            </Button>
          )}
          <Button type="submit" loading={saving}>
            Enregistrer
          </Button>
        </div>
      </form>
      {!isNew && (
        <p className="mt-3 text-[12px] text-subtle">
          <Badge>Info</Badge> Les QCM déjà réalisés par les étudiants ne sont pas modifiés.
        </p>
      )}
    </Dialog>
  )
}
