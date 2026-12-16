import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, Check, GraduationCap, Layers, Network, Pencil, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import Avatar from '../../components/app/Avatar'
import Button from '../../components/app/AppButton'
import ConfirmDialog from '../../components/app/ConfirmDialog'
import Dialog from '../../components/app/Dialog'
import DialogFooter from '../../components/app/DialogFooter'
import { Badge, EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/app/ui'
import ActionMenu from '../../components/classroom/ActionMenu'
import FormAlert from '../../components/forms/FormAlert'
import SelectField from '../../components/forms/SelectField'
import TextField from '../../components/forms/TextField'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { classTheme } from '../../lib/classTheme'
import { easeOutExpo } from '../../lib/motion'
import { formatNumber, plural } from '../../lib/format'
import { useToast } from '../../lib/toast'
import RequireActiveInstitution from './RequireActiveInstitution'

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

/* ------------------------------------------------------------------ Dialogues */

/** Création (avec nombre de semestres) ou renommage d'une filière. */
function ProgramDialog({ program, open, onClose, onSaved }) {
  const editing = Boolean(program)
  const { toast } = useToast()
  const [name, setName] = useState(program?.name ?? '')
  const [count, setCount] = useState('6')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setErrors({ name: 'Nom requis.' })
    setSaving(true)
    setFormError('')
    try {
      const saved = editing
        ? await apiFetch(`/institution/programs/${program.id}/`, { method: 'PATCH', body: { name } })
        : await apiFetch('/institution/programs/', { method: 'POST', body: { name, semesters_count: Number(count) } })
      toast(editing ? 'Filière renommée' : { title: 'Filière créée', description: `${saved.name} · ${plural(saved.semesters.length, 'semestre')}` })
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
      icon={GraduationCap}
      title={editing ? 'Renommer la filière' : 'Nouvelle filière'}
      description={editing ? undefined : 'Les semestres S1, S2… sont créés automatiquement.'}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        <TextField label="Nom de la filière" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="Ex. Génie logiciel" autoFocus />
        {!editing && (
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Nombre de semestres</p>
            <div role="radiogroup" aria-label="Nombre de semestres" className="inline-flex rounded-lg bg-canvas p-0.5 ring-1 ring-line">
              {['2', '4', '6', '8', '10'].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={count === n}
                  onClick={() => setCount(n)}
                  className={`tabular h-8 w-11 rounded-md text-[13px] transition ${count === n ? 'bg-white text-ink shadow-xs ring-1 ring-line' : 'text-muted hover:text-ink'}`}
                >
                  {n}
                </button>
              ))}
            </div>
            {errors.semesters_count && <p className="mt-1.5 text-[12.5px] text-danger">{errors.semesters_count}</p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? 'Enregistrer' : 'Créer la filière'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

/** Création (semestre préchoisi ou à choisir) ou modification d'une matière. */
function SubjectDialog({ target, program, onClose, onSaved }) {
  const editing = Boolean(target?.subject)
  const { toast } = useToast()
  const [semester, setSemester] = useState(target?.semester ? String(target.semester.id) : '')
  const [name, setName] = useState(target?.subject?.name ?? '')
  const [coefficient, setCoefficient] = useState(String(target?.subject?.coefficient ?? 1))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!name.trim()) next.name = 'Nom requis.'
    if (!editing && !semester) next.semester = 'Choisissez un semestre.'
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    setFormError('')
    try {
      const body = { name, coefficient: Number(String(coefficient).replace(',', '.')) }
      if (editing) await apiFetch(`/institution/subjects/${target.subject.id}/`, { method: 'PATCH', body })
      else await apiFetch('/institution/subjects/', { method: 'POST', body: { ...body, semester: Number(semester) } })
      toast(editing ? 'Matière mise à jour' : { title: 'Matière ajoutée', description: name.trim() })
      onSaved()
      onClose()
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const fixedSemester = editing || target?.semester
  return (
    <Dialog
      open={Boolean(target)}
      onClose={onClose}
      icon={BookOpen}
      title={editing ? 'Modifier la matière' : 'Nouvelle matière'}
      description={`${program.name}${target?.semester ? ` · ${target.semester.name}` : ''}${editing ? ` · ${target.subject.semester_name}` : ''}`}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        {!fixedSemester && (
          <SelectField
            label="Semestre"
            placeholder="Choisir…"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            error={errors.semester}
            options={program.semesters.map((s) => ({ value: String(s.id), label: s.name }))}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7.5rem]">
          <TextField label="Nom de la matière" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="Ex. Algorithmique" autoFocus />
          <TextField
            label="Coefficient"
            type="number"
            step="0.5"
            min="0.5"
            max="20"
            value={coefficient}
            onChange={(e) => setCoefficient(e.target.value)}
            error={errors.coefficient}
          />
        </div>
        <p className="text-[12.5px] text-muted">Le coefficient pondère la matière dans la moyenne générale des étudiants.</p>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? 'Enregistrer' : 'Ajouter la matière'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

/** Attribuer ou retirer des enseignants d'une matière (année en cours). */
function TeachersDialog({ subject, onClose, onChanged }) {
  const { toast } = useToast()
  const teachers = useApi(subject ? '/institution/teachers/' : null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const assigned = new Map((subject?.teachers ?? []).map((t) => [t.id, t.assignment]))

  const toggle = async (t) => {
    setBusy(t.id)
    setError('')
    try {
      if (assigned.has(t.id)) {
        await apiFetch(`/institution/assignments/${assigned.get(t.id)}/`, { method: 'DELETE' })
        toast({ title: 'Enseignant retiré', description: `${t.first_name} ${t.last_name} · ${subject.name}`, tone: 'info' })
      } else {
        await apiFetch('/institution/assignments/', { method: 'POST', body: { teacher: t.id, subject: subject.id } })
        toast({ title: 'Enseignant attribué', description: `${t.first_name} ${t.last_name} · ${subject.name}` })
      }
      await onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open={Boolean(subject)} onClose={onClose} icon={Users} title="Enseignants de la matière" description={subject ? `${subject.name} · ${subject.semester_name} · année en cours` : ''}>
      <FormAlert>{error}</FormAlert>
      {teachers.loading ? (
        <div className="space-y-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : teachers.error ? (
        <ErrorState error={teachers.error} onRetry={teachers.reload} />
      ) : teachers.data?.length === 0 ? (
        <EmptyState compact icon={Users} title="Aucun enseignant">
          Invitez d’abord vos enseignants depuis la page Enseignants.
        </EmptyState>
      ) : (
        <ul className="-mx-2 space-y-0.5">
          {teachers.data?.map((t) => {
            const on = assigned.has(t.id)
            const name = `${t.first_name} ${t.last_name}`.trim() || t.email
            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => toggle(t)}
                  disabled={busy !== null || t.status === 'disabled'}
                  aria-pressed={on}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-ink/[0.04] disabled:opacity-50"
                >
                  <Avatar user={{ id: t.id, initials: initialsOf(name) }} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{name}</span>
                    <span className="block truncate text-[12px] text-subtle">
                      {t.email}
                      {t.status !== 'active' && ` · ${t.status === 'disabled' ? 'désactivé' : 'compte non activé'}`}
                    </span>
                  </span>
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-md ring-1 transition ${on ? 'bg-brand text-white ring-brand' : 'bg-white ring-line-strong'}`}
                    aria-hidden="true"
                  >
                    {busy === t.id ? <span className="size-2 animate-pulse rounded-full bg-current" /> : on && <Check className="size-3.5" strokeWidth={2.5} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <DialogFooter note="Les changements sont enregistrés tout de suite.">
        <Button onClick={onClose}>Terminé</Button>
      </DialogFooter>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ Éléments */

function Coverage({ done, total, className = '' }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className={`flex items-center gap-2 ${className}`} title={`${done} sur ${total} matières ont un enseignant`}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink/6">
        <motion.div
          className={`h-full rounded-full ${pct === 100 ? 'bg-sage-600' : 'bg-sun-600'}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: easeOutExpo }}
        />
      </div>
      <span className="tabular text-[12px] text-muted">
        {done}/{total}
      </span>
    </div>
  )
}

function ProgramList({ programs, subjects, selectedId, onSelect, onCreate }) {
  return (
    <div className="rounded-xl bg-white shadow-xs ring-1 ring-line">
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
        <p className="text-[12.5px] font-medium text-muted">
          Filières <span className="tabular text-subtle">· {programs.length}</span>
        </p>
        <button type="button" onClick={onCreate} className="icon-btn size-7" aria-label="Nouvelle filière" title="Nouvelle filière">
          <Plus className="size-4" />
        </button>
      </div>
      <ul className="p-1.5" role="tablist" aria-label="Filières" aria-orientation="vertical">
        {programs.map((p) => {
          const list = subjects.filter((s) => s.program === p.id)
          const covered = list.filter((s) => s.teachers.length).length
          const active = p.id === selectedId
          return (
            <li key={p.id}>
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelect(p.id)}
                className={`relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors ${active ? 'bg-canvas' : 'hover:bg-ink/[0.03]'}`}
              >
                {active && <motion.span layoutId="program-marker" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brand" />}
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-[12px] font-semibold text-white"
                  style={{ backgroundColor: classTheme(p.id).base }}
                  aria-hidden="true"
                >
                  {initialsOf(p.name) || '?'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] ${active ? 'font-medium text-ink' : 'text-ink/85'}`}>{p.name}</span>
                  <span className="block truncate text-[11.5px] text-subtle">
                    {plural(p.semesters.length, 'semestre')} · {plural(list.length, 'matière')}
                  </span>
                </span>
                {list.length > 0 && (
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${covered === list.length ? 'bg-sage-600' : 'bg-honey-600'}`}
                    title={covered === list.length ? 'Toutes les matières ont un enseignant' : `${list.length - covered} matière(s) sans enseignant`}
                  />
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function SubjectCard({ subject, onEdit, onDelete, onTeachers }) {
  const hasTeacher = subject.teachers.length > 0
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.25, ease: easeOutExpo }}
      className="group flex flex-col rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-line transition-shadow hover:shadow-sm hover:ring-line-strong"
    >
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 pt-0.5 text-[13.5px] font-medium leading-snug text-ink">{subject.name}</p>
        <div className="-mr-1.5 -mt-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <ActionMenu
            small
            label={`Actions pour ${subject.name}`}
            items={[
              { label: 'Modifier', icon: Pencil, onClick: onEdit },
              { label: 'Gérer les enseignants', icon: UserPlus, onClick: onTeachers },
              { label: 'Supprimer', icon: Trash2, danger: true, onClick: onDelete },
            ]}
          />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>
          Coef. <span className="tabular text-ink">{formatNumber(subject.coefficient)}</span>
        </Badge>
        <Badge>
          <BookOpen className="size-3" /> <span className="tabular">{subject.courses_count}</span> cours
        </Badge>
      </div>
      <div className="mt-3 border-t border-dashed border-line pt-2.5">
        {hasTeacher ? (
          <button type="button" onClick={onTeachers} className="-mx-1 flex w-[calc(100%+0.5rem)] items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-ink/[0.04]">
            <span className="flex -space-x-1.5">
              {subject.teachers.slice(0, 3).map((t) => (
                <Avatar key={t.id} user={{ id: t.id, initials: initialsOf(t.name) }} size="xs" className="ring-2 ring-white" />
              ))}
            </span>
            <span className="min-w-0 truncate text-[12.5px] text-muted">{subject.teachers.map((t) => t.name).join(', ')}</span>
          </button>
        ) : (
          <button type="button" onClick={onTeachers} className="flex w-full items-center gap-2 text-left text-[12.5px] font-medium text-[#8a6a0c] hover:text-ink">
            <span className="grid size-6 place-items-center rounded-full border border-dashed border-honey-600/60">
              <UserPlus className="size-3" />
            </span>
            Attribuer un enseignant
          </button>
        )}
      </div>
    </motion.li>
  )
}

function AddTile({ onClick, label, empty }) {
  return (
    <li className="list-none">
      <button
        type="button"
        onClick={onClick}
        className={`flex h-full w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong px-4 text-[13px] text-muted transition-colors hover:border-sage-600/50 hover:bg-sage/40 hover:text-sage-600 ${empty ? 'min-h-[5.5rem] py-6' : 'min-h-[8.5rem] py-6'}`}
      >
        <Plus className="size-4" />
        {label}
      </button>
    </li>
  )
}

/* ------------------------------------------------------------------ Page */

function StructureContent() {
  const { toast } = useToast()
  const programs = useApi('/institution/programs/')
  const subjects = useApi('/institution/subjects/')
  const [selected, setSelected] = useState(null)
  const [semesterFilter, setSemesterFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [programDialog, setProgramDialog] = useState(null) // { program? }
  const [subjectTarget, setSubjectTarget] = useState(null)
  const [teachersFor, setTeachersFor] = useState(null)
  const [confirm, setConfirm] = useState(null) // { kind, item }
  const [deleting, setDeleting] = useState(false)

  const allSubjects = useMemo(() => subjects.data ?? [], [subjects.data])

  if (programs.loading || subjects.loading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Structure pédagogique" title="Filières et matières" />
        <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <Skeleton className="h-72" />
          <div className="space-y-3">
            <Skeleton className="h-16" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-32" />
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }
  if (programs.error || subjects.error) {
    return <ErrorState error={programs.error ?? subjects.error} onRetry={() => (programs.reload(), subjects.reload())} />
  }
  if (!programs.data || !subjects.data) return null

  const program = programs.data.find((p) => p.id === selected) ?? programs.data[0]
  const programSubjects = program ? allSubjects.filter((s) => s.program === program.id) : []
  const q = query.trim().toLowerCase()
  const matches = (s) => !q || s.name.toLowerCase().includes(q) || s.teachers.some((t) => t.name.toLowerCase().includes(q))
  const covered = programSubjects.filter((s) => s.teachers.length).length
  const semesters = program ? program.semesters.filter((s) => semesterFilter === 'all' || s.id === semesterFilter) : []
  // Le sujet ouvert dans « Enseignants » est relu à chaque rechargement.
  const teachersSubject = teachersFor && allSubjects.find((s) => s.id === teachersFor)

  const selectProgram = (id) => {
    setSelected(id)
    setSemesterFilter('all')
    setQuery('')
  }

  const doDelete = async () => {
    const { kind, item } = confirm
    setDeleting(true)
    try {
      if (kind === 'subject') {
        await apiFetch(`/institution/subjects/${item.id}/`, { method: 'DELETE' })
        toast({ title: 'Matière supprimée', description: item.name, tone: 'info' })
        subjects.reload()
      } else {
        await apiFetch(`/institution/programs/${item.id}/`, { method: 'DELETE' })
        toast({ title: 'Filière supprimée', description: item.name, tone: 'info' })
        setSelected(null)
        programs.reload()
      }
      setConfirm(null)
    } catch (err) {
      toast({ title: 'Suppression impossible', description: err.message, tone: 'error' })
      setConfirm(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Structure pédagogique"
        title="Filières et matières"
        actions={
          <Button icon={Plus} onClick={() => setProgramDialog({})}>
            Nouvelle filière
          </Button>
        }
      >
        Les matières de chaque semestre deviennent les classes de vos enseignants et de vos étudiants.
      </PageHeader>

      {programs.data.length === 0 ? (
        <EmptyState
          icon={Network}
          title="Construisez votre première filière"
          action={
            <Button icon={Plus} onClick={() => setProgramDialog({})}>
              Créer une filière
            </Button>
          }
        >
          Une filière regroupe des semestres (S1, S2…), générés automatiquement. Vous y ajouterez ensuite les matières, puis
          leurs enseignants.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div className="lg:sticky lg:top-16">
            <ProgramList
              programs={programs.data}
              subjects={allSubjects}
              selectedId={program.id}
              onSelect={selectProgram}
              onCreate={() => setProgramDialog({})}
            />
          </div>

          <section aria-label={program.name} className="min-w-0 space-y-5">
            {/* En-tête de la filière */}
            <div className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-line sm:p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[1.2rem] font-semibold tracking-tight">{program.name}</h2>
                  <dl className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-muted">
                    <div className="flex items-center gap-1.5">
                      <Layers className="size-3.5 text-subtle" />
                      <dt className="sr-only">Semestres</dt>
                      <dd>
                        <span className="tabular text-ink">{program.semesters.length}</span> semestres
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="size-3.5 text-subtle" />
                      <dt className="sr-only">Matières</dt>
                      <dd>
                        <span className="tabular text-ink">{programSubjects.length}</span> matières
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <GraduationCap className="size-3.5 text-subtle" />
                      <dt className="sr-only">Étudiants</dt>
                      <dd>
                        <span className="tabular text-ink">{program.students_count}</span> étudiants
                      </dd>
                    </div>
                    {programSubjects.length > 0 && (
                      <div className="flex items-center gap-2">
                        <dt>Enseignants attribués</dt>
                        <dd>
                          <Coverage done={covered} total={programSubjects.length} />
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button icon={Plus} variant="secondary" size="sm" onClick={() => setSubjectTarget({ semester: null })}>
                    Matière
                  </Button>
                  <ActionMenu
                    label="Actions de la filière"
                    items={[
                      { label: 'Renommer', icon: Pencil, onClick: () => setProgramDialog({ program }) },
                      { label: 'Supprimer la filière', icon: Trash2, danger: true, onClick: () => setConfirm({ kind: 'program', item: program }) },
                    ]}
                  />
                </div>
              </div>

              {/* Navigation des semestres + recherche */}
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                <div role="tablist" aria-label="Semestres" className="flex max-w-full gap-0.5 overflow-x-auto rounded-lg [scrollbar-width:none] bg-canvas p-0.5 ring-1 ring-line">
                  {[{ id: 'all', name: 'Tous' }, ...program.semesters].map((s) => {
                    const count = s.id === 'all' ? programSubjects.length : programSubjects.filter((x) => x.semester === s.id).length
                    const active = semesterFilter === s.id
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSemesterFilter(s.id)}
                        className={`relative flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] transition-colors ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
                      >
                        {active && <motion.span layoutId="semester-pill" className="absolute inset-0 rounded-md bg-white shadow-xs ring-1 ring-line" transition={{ duration: 0.25, ease: easeOutExpo }} />}
                        <span className="relative font-medium">{s.name}</span>
                        <span className={`tabular relative text-[11px] ${count ? 'text-subtle' : 'text-subtle/60'}`}>{count}</span>
                      </button>
                    )
                  })}
                </div>
                <label className="relative ml-auto w-full sm:w-56">
                  <span className="sr-only">Filtrer les matières</span>
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtrer matière ou enseignant"
                    className="h-8 w-full rounded-lg bg-white pl-8 pr-2.5 text-[13px] ring-1 ring-inset ring-line-strong placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-sage-600"
                  />
                </label>
              </div>
            </div>

            {/* Semestres */}
            {semesters.map((sem) => {
              const list = programSubjects.filter((s) => s.semester === sem.id)
              const shown = list.filter(matches)
              if (q && shown.length === 0) return null
              const coefTotal = list.reduce((sum, s) => sum + Number(s.coefficient), 0)
              // Vue « Tous » : un semestre vide tient sur une ligne discrète.
              if (list.length === 0 && semesterFilter === 'all') {
                return (
                  <div key={sem.id} className="-mt-3 flex items-center gap-3 rounded-lg border border-dashed border-line-strong px-3 py-1.5">
                    <span className="tabular grid h-6 min-w-8 place-items-center rounded-md bg-ink/8 px-1.5 text-[11.5px] font-medium text-muted">{sem.name}</span>
                    <span className="text-[13px] text-subtle">Semestre {sem.order} · aucune matière</span>
                    <button type="button" onClick={() => setSubjectTarget({ semester: sem })} className="btn-ghost btn-sm ml-auto">
                      <Plus className="size-3.5" /> Ajouter
                    </button>
                  </div>
                )
              }
              const semCovered = list.filter((s) => s.teachers.length).length
              return (
                <section key={sem.id} aria-labelledby={`sem-${sem.id}`}>
                  <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="tabular grid h-6 min-w-8 place-items-center rounded-md bg-ink px-1.5 text-[11.5px] font-medium text-white">{sem.name}</span>
                    <h3 id={`sem-${sem.id}`} className="text-[13.5px] font-medium text-ink">
                      Semestre {sem.order}
                    </h3>
                    <span className="text-[12.5px] text-subtle">
                      {plural(list.length, 'matière')}
                      {list.length > 0 && (
                        <>
                          {' '}
                          · coef. total <span className="tabular">{formatNumber(coefTotal)}</span>
                        </>
                      )}
                    </span>
                    {list.length > 0 && <Coverage done={semCovered} total={list.length} className="ml-auto" />}
                  </div>
                  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <AnimatePresence initial={false}>
                      {shown.map((s) => (
                        <SubjectCard
                          key={s.id}
                          subject={s}
                          onEdit={() => setSubjectTarget({ subject: s })}
                          onDelete={() => setConfirm({ kind: 'subject', item: s })}
                          onTeachers={() => setTeachersFor(s.id)}
                        />
                      ))}
                    </AnimatePresence>
                    {!q && (
                      <AddTile
                        empty={list.length === 0}
                        label={list.length === 0 ? `Aucune matière en ${sem.name} — ajouter la première` : 'Ajouter une matière'}
                        onClick={() => setSubjectTarget({ semester: sem })}
                      />
                    )}
                  </ul>
                </section>
              )
            })}
            {q && semesters.every((sem) => !programSubjects.some((s) => s.semester === sem.id && matches(s))) && (
              <EmptyState compact icon={Search} title="Aucun résultat">
                Aucune matière ni aucun enseignant ne correspond à « {query} ».
              </EmptyState>
            )}
          </section>
        </div>
      )}

      {programDialog && (
        <ProgramDialog
          open
          key={programDialog.program?.id ?? 'new'}
          program={programDialog.program}
          onClose={() => setProgramDialog(null)}
          onSaved={(p) => {
            programs.reload()
            subjects.reload()
            setSelected(p.id)
          }}
        />
      )}
      {subjectTarget && program && (
        <SubjectDialog
          key={subjectTarget.subject?.id ?? `new-${subjectTarget.semester?.id ?? 'any'}`}
          target={subjectTarget}
          program={program}
          onClose={() => setSubjectTarget(null)}
          onSaved={subjects.reload}
        />
      )}
      <TeachersDialog subject={teachersSubject} onClose={() => setTeachersFor(null)} onChanged={subjects.reload} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={doDelete}
        busy={deleting}
        danger
        confirmLabel="Supprimer"
        title={confirm?.kind === 'program' ? 'Supprimer cette filière ?' : 'Supprimer cette matière ?'}
        item={confirm && { title: confirm.item.name }}
      >
        {confirm?.kind === 'program'
          ? 'Possible uniquement si la filière ne contient ni matière ni étudiant. Ses semestres seront supprimés.'
          : 'Possible uniquement si aucun cours ni aucune évaluation n’y a été créé. Les affectations d’enseignants seront retirées.'}
      </ConfirmDialog>
    </div>
  )
}

export default function InstitutionStructure() {
  return (
    <div className="mx-auto max-w-[78rem]">
      <RequireActiveInstitution eyebrow="Structure pédagogique" title="Filières et matières">
        <StructureContent />
      </RequireActiveInstitution>
    </div>
  )
}
