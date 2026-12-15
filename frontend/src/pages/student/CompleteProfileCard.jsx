import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import AcademicFields from '../../components/forms/AcademicFields'
import { emptyAcademic, validateAcademic } from '../../components/forms/academic'
import FormAlert from '../../components/forms/FormAlert'
import Button from '../../components/app/AppButton'

/** Affiché aux comptes créés via Google : il manque encore le parcours académique. */
export default function CompleteProfileCard() {
  const { updateProfile } = useAuth()
  const [academic, setAcademic] = useState(emptyAcademic)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const nextErrors = validateAcademic(academic)
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      await updateProfile({
        program: Number(academic.program),
        semester: Number(academic.semester),
        level: academic.level,
      })
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-[2rem] bg-sun p-6 ring-[3px] ring-forest-900 sm:p-8">
      <h2 className="font-display text-2xl font-bold">Complète ton parcours</h2>
      <p className="mt-2 max-w-xl text-forest-900/75">
        Indique ton établissement, ta filière et ton semestre pour accéder aux cours et aux évaluations
        qui te concernent.
      </p>
      <form onSubmit={handleSubmit} noValidate className="mt-6 max-w-2xl space-y-5">
        <FormAlert>{formError}</FormAlert>
        <AcademicFields value={academic} onChange={setAcademic} errors={errors} disabled={saving} />
        <Button type="submit" variant="dark" loading={saving}>
          Enregistrer
        </Button>
      </form>
    </section>
  )
}
