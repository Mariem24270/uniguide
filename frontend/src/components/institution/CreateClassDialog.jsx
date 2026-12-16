import { Info, School } from 'lucide-react'
import { useState } from 'react'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatNumber } from '../../lib/format'
import Dialog from '../app/Dialog'
import DialogFooter from '../app/DialogFooter'
import FormAlert from '../forms/FormAlert'
import SelectField from '../forms/SelectField'
import TextField from '../forms/TextField'
import { useToast } from '../../lib/toast'

const NEW = 'new'

/**
 * Crée une classe pour un enseignant. Ordre logique du modèle : Filière → Matière → (Semestre).
 * - matière existante : son semestre et son coefficient en découlent (affichés, non modifiables) ;
 * - nouvelle matière : on choisit son semestre, son nom et son coefficient.
 * `asTeacher` : l'enseignant crée sa propre classe (API enseignant).
 */
export default function CreateClassDialog({ open, onClose, teachers = [], teacherId, onCreated, asTeacher = false }) {
  const { toast } = useToast()
  const base = asTeacher ? '/teacher' : '/institution'
  const programs = useApi(open ? `${base}/programs/` : null)
  const instSubjects = useApi(open && !asTeacher ? '/institution/subjects/' : null)
  const [form, setForm] = useState({
    teacher: teacherId ? String(teacherId) : '',
    program: '',
    program_name: '',
    semesters_count: '6',
    subject: '',
    semester_order: '',
    name: '',
    coefficient: '1',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const list = programs.data ?? []
  const loaded = Boolean(programs.data) && (asTeacher || Boolean(instSubjects.data))
  // Sans filière existante, on propose directement d'en créer une.
  const program = form.program || (loaded && list.length === 0 ? NEW : '')
  const isNewProgram = program === NEW
  const current = list.find((p) => String(p.id) === program)

  // Matières de la filière choisie (même forme pour les deux API).
  const subjects = !current
    ? []
    : asTeacher
      ? current.subjects
      : (instSubjects.data ?? []).filter((s) => s.program === current.id)
  // Sans matière dans la filière, on passe directement en « nouvelle matière ».
  const subjectChoice = form.subject || (program && (isNewProgram || (loaded && subjects.length === 0)) ? NEW : '')
  const isNewSubject = subjectChoice === NEW
  const chosen = subjects.find((s) => String(s.id) === subjectChoice)

  const teacherIdNum = asTeacher ? null : Number(form.teacher)
  const otherTeachers = (chosen?.teachers ?? []).filter((t) => t.id !== teacherIdNum)
  const alreadyMine = !asTeacher && chosen?.teachers.some((t) => t.id === teacherIdNum)
  const blocked = asTeacher && otherTeachers.length > 0

  const semesterOptions = isNewProgram
    ? Array.from({ length: Number(form.semesters_count) || 1 }, (_, i) => ({ value: String(i + 1), label: `S${i + 1}` }))
    : (current?.semesters ?? []).map((s) => ({ value: String(s.order), label: s.name }))

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!asTeacher && !form.teacher) next.teacher = 'Choisissez un enseignant.'
    if (!program) next.program = 'Choisissez une filière.'
    if (isNewProgram && !form.program_name.trim()) next.program_name = 'Nom de la filière requis.'
    if (!subjectChoice) next.subject = 'Choisissez une matière.'
    if (isNewSubject && !form.semester_order) next.semester_order = 'Semestre requis.'
    if (isNewSubject && !form.name.trim()) next.name = 'Nom de la matière requis.'
    setErrors(next)
    if (Object.keys(next).length || blocked) return
    setSaving(true)
    setFormError('')
    try {
      const body = {
        ...(asTeacher ? {} : { teacher: teacherIdNum }),
        ...(isNewSubject
          ? {
              semester_order: Number(form.semester_order),
              name: form.name,
              coefficient: form.coefficient.replace(',', '.'),
              ...(isNewProgram
                ? { program_name: form.program_name, semesters_count: Number(form.semesters_count) }
                : { program: current.id }),
            }
          : { subject: chosen.id, program: current.id }),
      }
      const created = await apiFetch(`${base}/classes/`, { method: 'POST', body })
      toast({ title: chosen ? 'Matière attribuée' : 'Classe créée', description: created.name })
      onCreated?.(created)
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
      size="sm:max-w-xl"
      icon={School}
      title="Créer une classe"
      description="Une classe correspond à une matière. Les étudiants de son semestre y ont accès automatiquement."
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        {!asTeacher && (
          <SelectField
            label="Enseignant"
            placeholder="Choisir…"
            value={form.teacher}
            onChange={set('teacher')}
            error={errors.teacher}
            options={teachers.map((t) => ({ value: String(t.id), label: `${t.first_name} ${t.last_name}` }))}
          />
        )}

        {/* 1. Filière */}
        <SelectField
          label="Filière"
          placeholder={loaded ? 'Choisir…' : 'Chargement…'}
          value={program}
          onChange={(e) => setForm((f) => ({ ...f, program: e.target.value, subject: '', semester_order: '' }))}
          error={errors.program}
          options={[...list.map((p) => ({ value: String(p.id), label: p.name })), { value: NEW, label: '+ Nouvelle filière…' }]}
        />
        {isNewProgram && (
          <div className="grid gap-4 rounded-xl bg-mint/20 p-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <TextField
              label="Nom de la nouvelle filière"
              placeholder="Ex. Licence Informatique"
              value={form.program_name}
              onChange={set('program_name')}
              error={errors.program_name}
            />
            <SelectField
              label="Semestres"
              value={form.semesters_count}
              onChange={set('semesters_count')}
              options={[2, 4, 6, 8, 10].map((n) => ({ value: String(n), label: String(n) }))}
            />
          </div>
        )}

        {/* 2. Matière : existante (le semestre en découle) ou nouvelle */}
        {program && (
          <SelectField
            label="Matière"
            placeholder="Choisir…"
            value={subjectChoice}
            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
            error={errors.subject}
            options={[
              ...subjects.map((s) => ({
                value: String(s.id),
                label: `${s.semester_name} — ${s.name}${s.teachers.length ? ` (${s.teachers.map((t) => t.name).join(', ')})` : ''}`,
              })),
              { value: NEW, label: '+ Nouvelle matière…' },
            ]}
          />
        )}

        {chosen && (
          <div className={`flex gap-3 rounded-xl p-4 text-sm ${blocked ? 'bg-coral/20' : 'bg-mint/25'}`}>
            <Info className="mt-0.5 size-4.5 shrink-0" />
            <div>
              <p>
                Semestre : <strong>{chosen.semester_name}</strong> (défini par la matière) · coefficient{' '}
                <strong>{formatNumber(chosen.coefficient)}</strong>
              </p>
              {otherTeachers.length > 0 && (
                <p className="mt-1">
                  {blocked
                    ? `Cette matière est déjà enseignée par ${otherTeachers.map((t) => t.name).join(', ')} : demandez à l’administrateur de vous l’attribuer.`
                    : `Déjà enseignée par ${otherTeachers.map((t) => t.name).join(', ')} : l’enseignant choisi sera ajouté.`}
                </p>
              )}
              {alreadyMine && <p className="mt-1">Cet enseignant a déjà cette matière.</p>}
            </div>
          </div>
        )}

        {isNewSubject && (
          <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)_7rem]">
            <SelectField
              label="Semestre"
              placeholder="—"
              value={form.semester_order}
              onChange={set('semester_order')}
              error={errors.semester_order}
              options={semesterOptions}
            />
            <TextField label="Nom de la matière" placeholder="Ex. Algorithmique" value={form.name} onChange={set('name')} error={errors.name} />
            <TextField label="Coefficient" inputMode="decimal" value={form.coefficient} onChange={set('coefficient')} error={errors.coefficient} />
          </div>
        )}

        <DialogFooter>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn-primary" disabled={saving || blocked || alreadyMine}>
            {saving ? 'Création…' : chosen ? 'Attribuer la matière' : 'Créer la classe'}
          </button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
