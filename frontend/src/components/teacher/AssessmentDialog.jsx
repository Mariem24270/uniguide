import { CalendarPlus, ClipboardCheck, FileText, FlaskConical, GraduationCap, Info, MessageCircleQuestion, NotebookPen, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { addDays, daysBetween, fromIso, toIso, weekStart } from '../../lib/calendar'
import { classTheme } from '../../lib/classTheme'
import { formatNumber } from '../../lib/format'
import Button from '../app/AppButton'
import Dialog from '../app/Dialog'
import DialogFooter from '../app/DialogFooter'
import MonthCalendar from '../app/MonthCalendar'
import Segmented from '../app/Segmented'
import FormAlert from '../forms/FormAlert'
import SelectField from '../forms/SelectField'
import TextField from '../forms/TextField'

const KINDS = [
  { value: 'quiz', label: 'Interrogation', the: 'l’interrogation', icon: MessageCircleQuestion },
  { value: 'homework', label: 'Devoir', the: 'le devoir', icon: NotebookPen },
  { value: 'practical', label: 'TP', the: 'le TP', icon: FlaskConical },
  { value: 'midterm', label: 'Contrôle', the: 'le contrôle', icon: FileText },
  { value: 'exam', label: 'Examen', the: 'l’examen', icon: GraduationCap },
]
const kindOf = (value) => KINDS.find((k) => k.value === value)
const SCALES = ['10', '20']
const WEIGHTS = [
  { value: '0.5', label: 'Légère' },
  { value: '1', label: 'Normale' },
  { value: '2', label: 'Forte' },
]
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'short' })

/** « TP — Suites numériques », numéroté si l'intitulé est déjà pris dans la matière. */
function suggestTitle(kind, chapter, taken) {
  const base = chapter ? `${kindOf(kind).label} — ${chapter.title}`.slice(0, 190) : kindOf(kind).label
  const free = (t) => !taken.some((x) => x === t.toLowerCase() || x.startsWith(`${t.toLowerCase()} `))
  if (chapter && free(base)) return base
  let n = chapter ? 2 : 1
  while (!free(`${base} ${n}`)) n++
  return `${base} ${n}`
}

function countdown(days) {
  if (days < 0) return days === -1 ? 'Hier' : `Il y a ${-days} jours`
  return days === 0 ? 'Aujourd’hui' : days === 1 ? 'Demain' : `Dans ${days} jours`
}

/** Composer une évaluation : quoi, sur quoi, quand, et ce que cela change dans la moyenne. */
export default function AssessmentDialog({ open, onClose, subject, chapters, assessment, onSaved }) {
  const editing = Boolean(assessment)
  const [today] = useState(() => toIso(new Date()))
  const agenda = useApi(`/teacher/subjects/${subject.id}/agenda/`)
  const [form, setForm] = useState(() => ({
    kind: assessment?.kind ?? 'midterm',
    assessment_date: assessment?.assessment_date ?? today,
    max_score: String(Number(assessment?.max_score ?? 20)),
    weight: String(Number(assessment?.weight ?? 1)),
    chapter: assessment?.chapter ? String(assessment.chapter) : '',
  }))
  // null : l'intitulé suit le type et le chapitre ; texte : l'enseignant l'a écrit lui-même.
  const [ownTitle, setOwnTitle] = useState(assessment?.title ?? null)
  const [customScale, setCustomScale] = useState(!SCALES.includes(form.max_score))
  const [customWeight, setCustomWeight] = useState(!WEIGHTS.some((w) => w.value === form.weight))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }))

  const rows = (agenda.data ?? []).filter((r) => !editing || r.id !== assessment.id)
  const mine = rows.filter((r) => r.own)
  const chapter = chapters.find((c) => String(c.id) === form.chapter)
  const title = ownTitle ?? suggestTitle(form.kind, chapter, mine.map((r) => r.title.toLowerCase()))
  const kind = kindOf(form.kind)

  const weight = Number(form.weight)
  const maxScore = Number(form.max_score)
  const others = mine.reduce((sum, r) => sum + r.weight, 0)
  const share = agenda.data && weight > 0 ? Math.round((weight / (others + weight)) * 100) : null

  const describe = (r) => `${kindOf(r.kind).label} (${r.subject})`
  const marks = {}
  for (const r of rows) marks[r.date] = marks[r.date] ? `${marks[r.date]}, ${describe(r)}` : describe(r)
  const monday = weekStart(form.assessment_date)
  const sunday = addDays(monday, 6)
  const sameDay = rows.filter((r) => r.date === form.assessment_date)
  const sameWeek = rows.filter((r) => r.date >= monday && r.date <= sunday)
  const days = daysBetween(today, form.assessment_date)

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!title.trim()) next.title = 'Donnez un intitulé à l’évaluation.'
    if (!(maxScore >= 1 && maxScore <= 100)) next.max_score = 'Entre 1 et 100.'
    if (!(weight >= 0.1 && weight <= 10)) next.weight = 'Entre 0,1 et 10.'
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    setFormError('')
    try {
      const saved = await apiFetch(editing ? `/teacher/assessments/${assessment.id}/` : '/teacher/assessments/', {
        method: editing ? 'PATCH' : 'POST',
        body: {
          ...form,
          title: title.trim(),
          max_score: maxScore,
          weight,
          chapter: form.chapter ? Number(form.chapter) : null,
          ...(editing ? {} : { subject: subject.id }),
        },
      })
      onSaved(saved)
      onClose()
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={editing ? ClipboardCheck : CalendarPlus}
      title={editing ? 'Modifier l’évaluation' : 'Nouvelle évaluation'}
      description={subject.name}
      size="sm:max-w-4xl"
    >
      <form onSubmit={submit} noValidate>
        {formError && (
          <div className="mb-5">
            <FormAlert>{formError}</FormAlert>
          </div>
        )}
        <div className="grid grid-cols-1 gap-x-9 gap-y-7 md:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-6">
            <KindPicker value={form.kind} onChange={(v) => set('kind', v)} />

            {chapters.length > 8 ? (
              <SelectField
                label="Chapitre évalué"
                placeholder="Toute la matière"
                options={chapters.map((c) => ({ value: String(c.id), label: `${c.title} (${c.course})` }))}
                value={form.chapter}
                onChange={(e) => set('chapter', e.target.value)}
                error={errors.chapter}
              />
            ) : (
              chapters.length > 0 && (
                <fieldset>
                  <legend className="mb-2.5 text-[13px] font-medium text-ink">Sur quoi porte-t-elle ?</legend>
                  <div className="flex flex-wrap gap-2">
                    <Chip active={!form.chapter} onClick={() => set('chapter', '')}>
                      Toute la matière
                    </Chip>
                    {chapters.map((c) => (
                      <Chip key={c.id} active={form.chapter === String(c.id)} onClick={() => set('chapter', String(c.id))} title={c.course}>
                        {c.title}
                      </Chip>
                    ))}
                  </div>
                  {errors.chapter && <p className="mt-2 text-[13px] text-danger">{errors.chapter}</p>}
                </fieldset>
              )
            )}

            <TextField
              label="Intitulé"
              value={title}
              maxLength={200}
              onChange={(e) => setOwnTitle(e.target.value)}
              error={errors.title}
              hint={ownTitle === null ? 'Proposé automatiquement, vous pouvez le changer.' : undefined}
            />

            <div>
              <Segmented
                legend="Importance dans la moyenne"
                name="weight"
                options={[...WEIGHTS.map((w, i) => ({ ...w, level: i + 1 })), { value: 'custom', label: 'Autre' }]}
                value={customWeight ? 'custom' : form.weight}
                onChange={(v) => {
                  setCustomWeight(v === 'custom')
                  if (v !== 'custom') set('weight', v)
                }}
              />
              {customWeight && (
                <TextField
                  label="Coefficient de l’évaluation"
                  type="number"
                  min="0.1"
                  max="10"
                  step="0.1"
                  className="mt-3 max-w-48"
                  value={form.weight}
                  onChange={(e) => set('weight', e.target.value)}
                  error={errors.weight}
                />
              )}
              {share !== null && (
                <div className="mt-3">
                  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-ink/8">
                    <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${share}%` }} />
                  </div>
                  <p className="mt-2 text-[13px] text-muted">
                    {mine.length === 0 ? (
                      'C’est la seule évaluation de la matière : elle fait toute la moyenne pour l’instant.'
                    ) : (
                      <>
                        Elle compte pour <strong className="font-semibold text-ink">{share} %</strong> de la moyenne de la matière.
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>

            <div>
              <Segmented
                legend="Notée sur"
                name="scale"
                options={[...SCALES.map((s) => ({ value: s, label: s })), { value: 'custom', label: 'Autre' }]}
                value={customScale ? 'custom' : form.max_score}
                onChange={(v) => {
                  setCustomScale(v === 'custom')
                  if (v !== 'custom') set('max_score', v)
                }}
              />
              {customScale && (
                <TextField
                  label="Note maximale"
                  type="number"
                  min="1"
                  max="100"
                  className="mt-3 max-w-48"
                  value={form.max_score}
                  onChange={(e) => set('max_score', e.target.value)}
                  error={errors.max_score}
                />
              )}
              {!customScale && errors.max_score && <p className="mt-2 text-[13px] text-danger">{errors.max_score}</p>}
            </div>
          </div>

          <div className="min-w-0 space-y-5 md:border-l md:border-line md:pl-9">
            <MonthCalendar
              label="Date de l’évaluation"
              value={form.assessment_date}
              onChange={(v) => set('assessment_date', v)}
              today={today}
              marks={marks}
            />
            {errors.assessment_date && <p className="text-[13px] text-danger">{errors.assessment_date}</p>}
            <DateAdvice sameDay={sameDay} sameWeek={sameWeek} describe={describe} past={!editing && days < 0} />
            <Preview subject={subject} title={title} kind={kind} date={form.assessment_date} days={days} maxScore={maxScore} />
          </div>
        </div>

        <DialogFooter note={editing ? null : 'Les étudiants inscrits seront prévenus.'}>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? 'Enregistrer' : days < 0 ? `Ajouter ${kind.the}` : `Programmer ${kind.the}`}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

function KindPicker({ value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-[13px] font-medium text-ink">Type d’évaluation</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {KINDS.map(({ value: v, label, icon: Icon }) => {
          const active = v === value
          return (
            <label
              key={v}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl px-1 py-3 text-[12.5px] transition has-focus-visible:outline-2 has-focus-visible:outline-sage-600 ${
                active ? 'bg-brand font-medium text-white' : 'bg-canvas text-muted hover:bg-sage hover:text-ink'
              }`}
            >
              <input type="radio" name="kind" value={v} checked={active} onChange={() => onChange(v)} className="sr-only" />
              <Icon aria-hidden="true" className={`size-5 ${active ? 'text-sun' : 'text-sage-600'}`} strokeWidth={1.8} />
              {label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function Chip({ active, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`max-w-full truncate rounded-full px-3.5 py-1.5 text-[13px] ring-1 ring-inset transition-colors ${
        active ? 'bg-sage font-medium text-brand ring-brand/45' : 'text-muted ring-line-strong hover:bg-canvas hover:text-ink'
      }`}
      {...props}
    >
      {children}
    </button>
  )
}

function DateAdvice({ sameDay, sameWeek, describe, past }) {
  const clash = sameDay.length > 0
  const text = clash
    ? `Vos étudiants ont déjà ce jour-là : ${sameDay.map(describe).join(', ')}.`
    : sameWeek.length > 0
      ? `Déjà prévu cette semaine-là : ${sameWeek.map(describe).join(', ')}.`
      : past
        ? 'Date passée : vous pourrez saisir les notes tout de suite.'
        : null
  if (!text) return null
  const Icon = clash ? TriangleAlert : Info
  return (
    <p role="status" className={`flex gap-2.5 rounded-xl px-3.5 py-3 text-[13px] leading-snug ${clash ? 'bg-rose text-danger' : 'bg-honey/45 text-ink'}`}>
      <Icon aria-hidden="true" className="mt-px size-4 shrink-0" />
      <span>{text}</span>
    </p>
  )
}

function Preview({ subject, title, kind, date, days, maxScore }) {
  const d = fromIso(date)
  return (
    <div>
      <p className="mb-2 text-[12.5px] text-muted">Ce que verront les étudiants</p>
      <div className="flex gap-3.5 rounded-2xl bg-canvas p-3.5">
        <div className="grid w-13 shrink-0 content-center self-start rounded-xl py-2 text-center text-white" style={{ backgroundColor: classTheme(subject.id).base }}>
          <span className="text-[19px] font-semibold leading-none">{d.getDate()}</span>
          <span className="mt-1 text-[11px] leading-none text-white/85">{monthFmt.format(d)}</span>
        </div>
        <div className="min-w-0">
          <p className="break-words text-[14px] font-medium leading-snug text-ink">{title.trim() || kind.label}</p>
          <p className="mt-1 text-[12.5px] leading-snug text-muted">
            {subject.name}, {dayFmt.format(d)}
            {maxScore > 0 && `, sur ${formatNumber(maxScore)}`}
          </p>
          <p className="mt-1 text-[12.5px] font-medium text-brand">{countdown(days)}</p>
        </div>
      </div>
    </div>
  )
}
