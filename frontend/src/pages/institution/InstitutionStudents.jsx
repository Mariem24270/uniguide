import { Check, GraduationCap, Inbox, Pencil, RotateCcw, Search, UserCheck, UserX, X } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import Avatar from '../../components/app/Avatar'
import Button from '../../components/app/AppButton'
import Dialog from '../../components/app/Dialog'
import DialogFooter from '../../components/app/DialogFooter'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import ActionMenu from '../../components/classroom/ActionMenu'
import { fieldClass } from '../../components/forms/fieldStyles'
import FormAlert from '../../components/forms/FormAlert'
import SelectField from '../../components/forms/SelectField'
import TextField from '../../components/forms/TextField'
import { levels } from '../../data/levels'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatDate, formatRelative, plural } from '../../lib/format'
import { useToast } from '../../lib/toast'
import RequireActiveInstitution from './RequireActiveInstitution'

const tabs = [
  { value: 'pending', label: 'Demandes', icon: Inbox },
  { value: 'approved', label: 'Inscrits', icon: UserCheck },
  { value: 'rejected', label: 'Refusés', icon: UserX },
]

const selectClass =
  'h-9 rounded-lg bg-white pl-3 pr-8 text-[13px] ring-1 ring-line outline-none transition focus:ring-2 focus:ring-brand/30 disabled:opacity-50'

function StudentsContent() {
  const [params, setParams] = useSearchParams()
  const tab = tabs.some((t) => t.value === params.get('statut')) ? params.get('statut') : null
  const programs = useApi('/institution/programs/')
  const [program, setProgram] = useState('')
  const [semester, setSemester] = useState('')
  const [query, setQuery] = useState('')
  const [rejecting, setRejecting] = useState(null)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(null)
  const { toast } = useToast()

  const filters = new URLSearchParams()
  if (program) filters.set('program', program)
  if (semester) filters.set('semester', semester)
  const students = useApi(`/institution/students/?${filters}`)

  const all = students.data ?? []
  const counts = Object.fromEntries(tabs.map((t) => [t.value, all.filter((s) => s.status === t.value).length]))
  // Par défaut : les demandes s'il y en a, sinon les inscrits.
  const current = tab ?? (counts.pending ? 'pending' : 'approved')
  const semesters = programs.data?.find((p) => String(p.id) === program)?.semesters ?? []
  const q = query.trim().toLowerCase()
  const list = all.filter(
    (s) =>
      s.status === current &&
      (!q || `${s.first_name} ${s.last_name} ${s.email} ${s.matricule}`.toLowerCase().includes(q)),
  )

  const decide = async (student, decision, note = '') => {
    setBusy(student.id)
    try {
      await apiFetch(`/institution/students/${student.id}/enrollment/`, { method: 'POST', body: { decision, note } })
      const name = `${student.first_name} ${student.last_name}`.trim()
      toast(
        decision === 'approve'
          ? { title: `${name} est inscrit(e)`, description: 'Ses classes et cours sont maintenant accessibles.', tone: 'success' }
          : { title: `Demande de ${name} refusée`, description: 'L’étudiant(e) a été prévenu(e).' },
      )
      setRejecting(null)
      students.reload()
    } catch (err) {
      toast({ title: 'Action impossible', description: err.message, tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Étudiants" title="Inscriptions des étudiants">
        Chaque étudiant qui choisit votre établissement envoie une demande. Il n’accède aux classes, cours et notes
        qu’après votre validation.
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <nav className="-mb-px flex max-w-full gap-1 overflow-x-auto" aria-label="Statut d’inscription">
          {tabs.map(({ value, label, icon: Icon }) => {
            const active = current === value
            return (
              <button
                key={value}
                type="button"
                onClick={() => setParams(value === 'approved' && !counts.pending ? {} : { statut: value })}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[13.5px] transition ${
                  active ? 'border-brand font-medium text-ink' : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                <Icon className="size-4" />
                {label}
                <span
                  className={`tabular rounded-md px-1.5 text-[11.5px] ${
                    value === 'pending' && counts.pending ? 'bg-honey text-honey-600' : 'bg-canvas text-subtle'
                  }`}
                >
                  {students.data ? counts[value] : '·'}
                </span>
              </button>
            )
          })}
        </nav>
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Filière"
          value={program}
          onChange={(e) => (setProgram(e.target.value), setSemester(''))}
          className={selectClass}
        >
          <option value="">Toutes les filières</option>
          {(programs.data ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Semestre"
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          disabled={!program}
          className={selectClass}
        >
          <option value="">Tous les semestres</option>
          {semesters.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="relative min-w-56 flex-1 sm:max-w-72">
          <span className="sr-only">Rechercher</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom, e-mail, matricule…"
            className={`${fieldClass(false)} h-9 pl-9 text-[13px]`}
          />
        </label>
      </div>

      {students.loading ? (
        <PageSkeleton />
      ) : students.error ? (
        <ErrorState error={students.error} onRetry={students.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={current === 'pending' ? Inbox : GraduationCap} title={emptyTitles[current]}>
          {q || program ? 'Aucun étudiant ne correspond à ces critères.' : emptyTexts[current]}
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-line">
          <ul className="divide-y divide-line">
            {list.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
                  <Avatar user={s} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-ink">
                      {s.first_name} {s.last_name}
                    </p>
                    <p className="truncate text-[12.5px] text-muted">{s.email}</p>
                  </div>
                </div>
                <div className="min-w-0 basis-56 text-[13px]">
                  <p className="truncate text-ink">{s.program_name ?? 'Parcours incomplet'}</p>
                  <p className="text-muted">
                    {s.level_label || '—'} · {s.semester_name ?? '—'}
                    {s.matricule && <span className="text-subtle"> · {s.matricule}</span>}
                  </p>
                </div>
                <p className="basis-36 text-[12.5px] text-subtle">
                  {current === 'pending'
                    ? `Demande ${formatRelative(s.requested_at ?? s.joined)}`
                    : s.reviewed_at
                      ? `${current === 'approved' ? 'Validé' : 'Refusé'} le ${formatDate(s.reviewed_at, true)}`
                      : `Inscrit le ${formatDate(s.joined, true)}`}
                  {current === 'rejected' && s.note && <span className="block truncate text-muted">« {s.note} »</span>}
                </p>
                <div className="ml-auto flex items-center gap-2">
                  {current === 'pending' ? (
                    <>
                      <Button size="sm" variant="secondary" icon={X} disabled={busy === s.id} onClick={() => setRejecting(s)}>
                        Refuser
                      </Button>
                      <Button size="sm" icon={Check} loading={busy === s.id} onClick={() => decide(s, 'approve')}>
                        Valider
                      </Button>
                    </>
                  ) : current === 'rejected' ? (
                    <Button size="sm" variant="secondary" icon={RotateCcw} loading={busy === s.id} onClick={() => decide(s, 'approve')}>
                      Valider finalement
                    </Button>
                  ) : (
                    <ActionMenu
                      small
                      label={`Actions pour ${s.first_name}`}
                      items={[
                        { label: 'Modifier', icon: Pencil, onClick: () => setEditing(s) },
                        { label: 'Retirer l’inscription', icon: UserX, danger: true, onClick: () => setRejecting(s) },
                      ]}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-line bg-canvas/50 px-5 py-2.5 text-[12px] text-subtle">
            {plural(list.length, 'étudiant')}
          </p>
        </div>
      )}

      <EditStudentDialog
        key={editing?.id ?? 'none'}
        student={editing}
        programs={programs.data ?? []}
        onClose={() => setEditing(null)}
        onSaved={(s) => {
          toast({ title: 'Informations mises à jour', description: `${s.first_name} ${s.last_name}`, tone: 'success' })
          setEditing(null)
          students.reload()
        }}
      />

      <RejectDialog
        student={rejecting}
        busy={busy === rejecting?.id}
        onClose={() => setRejecting(null)}
        onConfirm={(note) => decide(rejecting, 'reject', note)}
      />
    </div>
  )
}

const emptyTitles = { pending: 'Aucune demande en attente', approved: 'Aucun étudiant inscrit', rejected: 'Aucune demande refusée' }
const emptyTexts = {
  pending: 'Les nouvelles demandes d’inscription apparaîtront ici, et vous serez notifié à chaque demande.',
  approved: 'Les étudiants que vous validez apparaîtront ici.',
  rejected: 'Les demandes que vous refusez restent consultables ici.',
}

/** L'établissement corrige l'identité ou le parcours (ex. passage en S2) : l'étudiant ne le peut plus. */
function EditStudentDialog({ student, programs, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    first_name: student?.first_name ?? '',
    last_name: student?.last_name ?? '',
    program: student?.program ? String(student.program) : '',
    semester: student?.semester ? String(student.semester) : '',
    level: student?.level ?? '',
    matricule: student?.matricule ?? '',
  }))
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const semesters = programs.find((p) => String(p.id) === form.program)?.semesters ?? []

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const saved = await apiFetch(`/institution/students/${student.id}/`, {
        method: 'PATCH',
        body: { ...form, program: Number(form.program), semester: Number(form.semester) },
      })
      onSaved(saved)
    } catch (err) {
      setError(err.message)
      setFieldErrors(err.fieldErrors ?? {})
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={Boolean(student)}
      onClose={onClose}
      icon={Pencil}
      title="Modifier l’étudiant"
      description="Identité et parcours certifiés par l’établissement. L’étudiant ne peut plus les modifier lui-même."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormAlert>{error}</FormAlert>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Prénom" value={form.first_name} onChange={(e) => set({ first_name: e.target.value })} error={fieldErrors.first_name} />
          <TextField label="Nom" value={form.last_name} onChange={(e) => set({ last_name: e.target.value })} error={fieldErrors.last_name} />
        </div>
        <SelectField
          label="Filière"
          placeholder="Choisir…"
          value={form.program}
          onChange={(e) => set({ program: e.target.value, semester: '' })}
          options={programs.map((p) => ({ value: String(p.id), label: p.name }))}
          error={fieldErrors.program}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Niveau"
            placeholder="Choisir…"
            value={form.level}
            onChange={(e) => set({ level: e.target.value })}
            options={levels}
            error={fieldErrors.level}
          />
          <SelectField
            label="Semestre"
            placeholder="Choisir…"
            value={form.semester}
            disabled={!form.program}
            onChange={(e) => set({ semester: e.target.value })}
            options={semesters.map((s) => ({ value: String(s.id), label: s.name }))}
            error={fieldErrors.semester}
          />
        </div>
        <TextField label="Matricule" value={form.matricule} onChange={(e) => set({ matricule: e.target.value })} error={fieldErrors.matricule} />
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={saving} disabled={!form.program || !form.semester || !form.level}>
            Enregistrer
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

function RejectDialog({ student, busy, onClose, onConfirm }) {
  const [note, setNote] = useState('')
  const approved = student?.status === 'approved'
  const close = () => {
    setNote('')
    onClose()
  }
  return (
    <Dialog
      open={Boolean(student)}
      onClose={close}
      icon={UserX}
      tone="danger"
      title={approved ? 'Retirer l’inscription ?' : 'Refuser la demande ?'}
      description={
        student &&
        `${student.first_name} ${student.last_name} n’aura plus accès aux classes, cours et notes de l’établissement.`
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onConfirm(note)
          setNote('')
        }}
        className="space-y-4"
      >
        <label className="block">
          <span className="text-[13px] font-medium text-ink">Motif (facultatif, visible par l’étudiant)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="Ex. : inconnu de la scolarité, mauvais semestre…"
            className={`${fieldClass(false)} mt-1.5 resize-none py-2`}
          />
        </label>
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={close}>
            Annuler
          </Button>
          <Button type="submit" variant="danger" loading={busy}>
            {approved ? 'Retirer l’inscription' : 'Refuser la demande'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

export default function InstitutionStudents() {
  return (
    <div className="mx-auto max-w-6xl">
      <RequireActiveInstitution eyebrow="Étudiants" title="Étudiants">
        <StudentsContent />
      </RequireActiveInstitution>
    </div>
  )
}
