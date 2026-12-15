import { useState } from 'react'
import { apiFetch } from '../../lib/api'
import Dialog from '../app/Dialog'
import FormAlert from '../forms/FormAlert'
import SelectField from '../forms/SelectField'
import TextField from '../forms/TextField'
import Button from '../app/AppButton'

const assessmentKinds = [
  { value: 'quiz', label: 'Interrogation' },
  { value: 'homework', label: 'Devoir' },
  { value: 'practical', label: 'TP' },
  { value: 'midterm', label: 'Contrôle' },
  { value: 'exam', label: 'Examen' },
]

/** Création ou modification d'une évaluation (barème, poids, chapitre évalué). */
export default function AssessmentDialog({ open, onClose, subject, chapters, assessment, onSaved }) {
  const editing = Boolean(assessment)
  const [form, setForm] = useState(() => ({
    title: assessment?.title ?? '',
    kind: assessment?.kind ?? 'midterm',
    assessment_date: assessment?.assessment_date ?? new Date().toLocaleDateString('sv-SE'),
    max_score: String(assessment?.max_score ?? 20),
    weight: String(assessment?.weight ?? 1),
    chapter: assessment?.chapter ? String(assessment.chapter) : '',
  }))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.title.trim()) next.title = 'Titre requis.'
    if (!form.assessment_date) next.assessment_date = 'Date requise.'
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    setFormError('')
    const body = {
      ...form,
      max_score: Number(form.max_score),
      weight: Number(form.weight),
      chapter: form.chapter ? Number(form.chapter) : null,
      ...(editing ? {} : { subject: subject.id }),
    }
    try {
      const saved = await apiFetch(editing ? `/teacher/assessments/${assessment.id}/` : '/teacher/assessments/', {
        method: editing ? 'PATCH' : 'POST',
        body,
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
    <Dialog open={open} onClose={onClose} title={editing ? 'Modifier l’évaluation' : 'Nouvelle évaluation'} size="max-w-xl">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        <TextField label="Intitulé" value={form.title} onChange={set('title')} error={errors.title} placeholder="Contrôle 1 — Boucles" />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Type" placeholder="Type" options={assessmentKinds} value={form.kind} onChange={set('kind')} error={errors.kind} />
          <TextField label="Date" type="date" value={form.assessment_date} onChange={set('assessment_date')} error={errors.assessment_date} />
          <TextField label="Noté sur" type="number" min="1" max="100" value={form.max_score} onChange={set('max_score')} error={errors.max_score} />
          <TextField
            label="Poids dans la moyenne"
            type="number"
            min="0.1"
            step="0.5"
            max="10"
            value={form.weight}
            onChange={set('weight')}
            error={errors.weight}
          />
        </div>
        <SelectField
          label="Chapitre évalué (facultatif)"
          placeholder="Aucun chapitre précis"
          options={chapters.map((c) => ({ value: String(c.id), label: `${c.title} — ${c.course}` }))}
          value={form.chapter}
          onChange={set('chapter')}
          error={errors.chapter}
          hint="Permet le diagnostic par chapitre chez l’étudiant."
        />
        <Button type="submit" variant="dark" loading={saving}>
          {editing ? 'Enregistrer' : 'Créer l’évaluation'}
        </Button>
      </form>
    </Dialog>
  )
}
