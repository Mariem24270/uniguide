import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AuthLayout from '../components/auth/AuthLayout'
import CheckInbox from '../components/auth/CheckInbox'
import FormAlert from '../components/forms/FormAlert'
import SelectField from '../components/forms/SelectField'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import { isEmail } from '../lib/validation'

const types = [
  { value: 'university', label: 'Université' },
  { value: 'institute', label: 'Institut supérieur' },
]

const benefits = [
  'Vos filières, semestres et matières en un seul endroit',
  'Des comptes enseignants créés par invitation sécurisée',
  'Un suivi des étudiants en difficulté, matière par matière',
]

const empty = {
  institution_name: '',
  institution_type: '',
  address: '',
  first_name: '',
  last_name: '',
  job_title: '',
  email: '',
  password: '',
}

/** Inscription d'un établissement et de son administrateur (compte professionnel). */
export default function RegisterInstitution() {
  const { registerInstitution } = useAuth()
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState('')

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.institution_name.trim()) next.institution_name = 'Indiquez le nom de l’établissement.'
    if (!form.institution_type) next.institution_type = 'Choisissez le type d’établissement.'
    if (!form.first_name.trim()) next.first_name = 'Indiquez votre prénom.'
    if (!form.last_name.trim()) next.last_name = 'Indiquez votre nom.'
    if (!isEmail(form.email)) next.email = 'Saisissez une adresse e-mail valide.'
    if (form.password.length < 8) next.password = 'Au moins 8 caractères.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return

    setSubmitting(true)
    try {
      const { email } = await registerInstitution(form)
      setSentTo(email)
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (sentTo) {
    return (
      <AuthLayout
        title="Consultez votre boîte mail."
        subtitle="Votre espace est créé, il reste à confirmer votre adresse."
        brandTitle="Plus qu’un clic"
        brandHighlight="et c’est parti."
        footer={
          <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Aller à la connexion
          </Link>
        }
      >
        <CheckInbox email={sentTo} resendPath="/auth/email/resend/">
          Cliquez sur le lien que nous venons d’envoyer. Il est valable 3 jours.
        </CheckInbox>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Inscrire votre établissement."
      subtitle="Créez l’espace de votre université ou institut, puis invitez vos enseignants."
      brandTitle="Un espace pour"
      brandHighlight="tout l’établissement."
      benefits={benefits}
      footer={
        <>
          Déjà inscrit ?{' '}
          <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Se connecter
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <FormAlert>{formError}</FormAlert>
        <fieldset className="space-y-4" disabled={submitting}>
          <legend className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-forest-600">Établissement</legend>
          <TextField
            label="Nom de l’établissement"
            value={form.institution_name}
            onChange={update('institution_name')}
            error={errors.institution_name}
            placeholder="Institut supérieur du numérique"
            autoComplete="organization"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Type"
              placeholder="Choisir"
              options={types}
              value={form.institution_type}
              onChange={update('institution_type')}
              error={errors.institution_type}
            />
            <TextField
              label="Ville / adresse (facultatif)"
              value={form.address}
              onChange={update('address')}
              error={errors.address}
              autoComplete="address-level2"
            />
          </div>
        </fieldset>

        <fieldset className="space-y-4" disabled={submitting}>
          <legend className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-forest-600">Administrateur</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Prénom" value={form.first_name} onChange={update('first_name')} error={errors.first_name} autoComplete="given-name" />
            <TextField label="Nom" value={form.last_name} onChange={update('last_name')} error={errors.last_name} autoComplete="family-name" />
          </div>
          <TextField
            label="Fonction (facultatif)"
            value={form.job_title}
            onChange={update('job_title')}
            placeholder="Directeur des études, scolarité…"
            autoComplete="organization-title"
          />
          <TextField
            label="Adresse e-mail professionnelle"
            type="email"
            value={form.email}
            onChange={update('email')}
            error={errors.email}
            autoComplete="email"
          />
          <TextField
            label="Mot de passe"
            type="password"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            hint="8 caractères minimum."
            autoComplete="new-password"
          />
        </fieldset>

        <p className="rounded-2xl bg-sun/40 px-4 py-3 text-sm">
          Votre établissement sera visible par les étudiants après validation par l’équipe UniGuide.
        </p>
        <Button type="submit" variant="dark" size="lg" loading={submitting} className="w-full">
          Créer l’espace établissement
        </Button>
      </form>
    </AuthLayout>
  )
}
