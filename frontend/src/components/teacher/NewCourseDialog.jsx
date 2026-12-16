import { BookPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { apiFetch } from '../../lib/api'
import Dialog from '../app/Dialog'
import DialogFooter from '../app/DialogFooter'
import FormAlert from '../forms/FormAlert'
import TextAreaField from '../forms/TextAreaField'
import TextField from '../forms/TextField'

/** Création d'un cours ; on est ensuite redirigé vers sa page (chapitres, PDF, publication). */
export default function NewCourseDialog({ open, onClose, subjectId }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: '', description: '', is_published: false })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return setErrors({ title: 'Titre requis.' })
    setSaving(true)
    setFormError('')
    try {
      const course = await apiFetch('/teacher/courses/', { method: 'POST', body: { ...form, subject: subjectId } })
      navigate(`/enseignant/cours/${course.id}`)
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} icon={BookPlus} title="Nouveau cours" description="Vous ajouterez ensuite les chapitres et les PDF.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        <TextField label="Titre" placeholder="Ex. Introduction aux réseaux" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} />
        <TextAreaField
          label="Description (facultatif)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <label className={`flex cursor-pointer items-center gap-3.5 rounded-xl p-3.5 ring-1 transition has-focus-visible:outline-2 has-focus-visible:outline-sage-600 ${form.is_published ? 'bg-sage ring-brand/40' : 'ring-line hover:bg-canvas'}`}>
          <input
            type="checkbox"
            checked={form.is_published}
            onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
            className="sr-only"
          />
          <span aria-hidden="true" className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${form.is_published ? 'bg-brand' : 'bg-ink/15'}`}>
            <span className={`size-5 rounded-full bg-white shadow-sm transition-transform ${form.is_published ? 'translate-x-4' : ''}`} />
          </span>
          <span>
            <span className="block text-[13.5px] font-medium text-ink">Publier tout de suite</span>
            <span className="block text-[12.5px] text-muted">
              {form.is_published ? 'Les étudiants seront prévenus dès la création.' : 'Le cours reste un brouillon, visible par vous seul.'}
            </span>
          </span>
        </label>
        <DialogFooter>
          <button type="button" className="btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Création…' : 'Créer le cours'}</button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
