import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { useGoogleSignIn } from '../auth/useGoogleSignIn'
import AuthLayout from '../components/auth/AuthLayout'
import CheckInbox from '../components/auth/CheckInbox'
import GoogleButton from '../components/auth/GoogleButton'
import OrDivider from '../components/auth/OrDivider'
import AcademicFields from '../components/forms/AcademicFields'
import { emptyAcademic, validateAcademic } from '../components/forms/academic'
import FormAlert from '../components/forms/FormAlert'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import { easeOutExpo } from '../lib/motion'
import { isEmail } from '../lib/validation'

const ACCOUNT_FIELDS = ['first_name', 'last_name', 'email', 'password']
const steps = ['Ton compte', 'Ton parcours']

function validateAccount(account) {
  const errors = {}
  if (!account.first_name.trim()) errors.first_name = 'Saisis ton prénom.'
  if (!account.last_name.trim()) errors.last_name = 'Saisis ton nom.'
  if (!isEmail(account.email)) errors.email = 'Saisis une adresse e-mail valide.'
  if (account.password.length < 8) errors.password = 'Au moins 8 caractères.'
  if (account.confirm !== account.password) errors.confirm = 'Les mots de passe ne correspondent pas.'
  return errors
}

function StepIndicator({ step }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-900/55">
        Étape {step + 1} sur {steps.length} · {steps[step]}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {steps.map((label, i) => (
          <span key={label} className="h-1.5 overflow-hidden rounded-full bg-forest-900/10">
            <motion.span
              className="block h-full origin-left rounded-full bg-forest-900"
              initial={false}
              animate={{ scaleX: i <= step ? 1 : 0 }}
              transition={{ duration: 0.5, ease: easeOutExpo }}
            />
          </span>
        ))}
      </div>
    </div>
  )
}

export default function Register() {
  const { register } = useAuth()
  const google = useGoogleSignIn()

  const [step, setStep] = useState(0)
  const [account, setAccount] = useState({ first_name: '', last_name: '', email: '', password: '', confirm: '' })
  const [academic, setAcademic] = useState(emptyAcademic)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState('')

  const update = (field) => (e) => setAccount((a) => ({ ...a, [field]: e.target.value }))

  const goToAcademic = (e) => {
    e.preventDefault()
    const nextErrors = validateAccount(account)
    setErrors(nextErrors)
    setFormError('')
    if (!Object.keys(nextErrors).length) setStep(1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const nextErrors = validateAcademic(academic)
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    try {
      const { email } = await register({
        first_name: account.first_name.trim(),
        last_name: account.last_name.trim(),
        email: account.email.trim(),
        password: account.password,
        program: Number(academic.program),
        semester: Number(academic.semester),
        level: academic.level,
      })
      setSentTo(email)
    } catch (err) {
      const fieldErrors = err.fieldErrors ?? {}
      setErrors(fieldErrors)
      setFormError(err.message)
      // Erreur sur l'e-mail ou le mot de passe : on revient à la première étape.
      if (ACCOUNT_FIELDS.some((field) => fieldErrors[field])) setStep(0)
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || google.loading

  if (sentTo) {
    return (
      <AuthLayout
        title="Regarde ta boîte mail."
        subtitle="Ton compte est créé, il reste à confirmer ton adresse."
        brandTitle="Plus qu’un clic"
        brandHighlight="et c’est parti."
        footer={
          <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Aller à la connexion
          </Link>
        }
      >
        <CheckInbox email={sentTo} resendPath="/auth/email/resend/">
          Clique sur le lien que nous venons d’envoyer. Il est valable 3 jours. Ta demande partira ensuite vers ton établissement.
        </CheckInbox>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Crée ton espace."
      subtitle="Quelques secondes suffisent pour commencer à apprendre autrement."
      brandTitle="Ton parcours"
      brandHighlight="commence ici."
      footer={
        <>
          Déjà inscrit ?{' '}
          <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Se connecter
          </Link>
        </>
      }
    >
      <StepIndicator step={step} />

      <AnimatePresence mode="wait" initial={false}>
        {step === 0 ? (
          <motion.div
            key="compte"
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.35, ease: easeOutExpo }}
            className="space-y-6"
          >
            <GoogleButton onClick={google.signIn} loading={google.loading} disabled={submitting} />
            <FormAlert>{google.error}</FormAlert>
            <OrDivider />

            <form onSubmit={goToAcademic} noValidate className="space-y-4">
              <FormAlert>{formError}</FormAlert>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Prénom" autoComplete="given-name" value={account.first_name} onChange={update('first_name')} error={errors.first_name} disabled={busy} />
                <TextField label="Nom" autoComplete="family-name" value={account.last_name} onChange={update('last_name')} error={errors.last_name} disabled={busy} />
              </div>
              <TextField
                label="Adresse e-mail"
                type="email"
                autoComplete="email"
                placeholder="prenom.nom@exemple.com"
                value={account.email}
                onChange={update('email')}
                error={errors.email}
                disabled={busy}
              />
              <TextField
                label="Mot de passe"
                type="password"
                autoComplete="new-password"
                hint="Au moins 8 caractères, pas uniquement des chiffres."
                value={account.password}
                onChange={update('password')}
                error={errors.password}
                disabled={busy}
              />
              <TextField
                label="Confirme le mot de passe"
                type="password"
                autoComplete="new-password"
                value={account.confirm}
                onChange={update('confirm')}
                error={errors.confirm}
                disabled={busy}
              />
              <Button type="submit" variant="dark" size="lg" disabled={google.loading} className="mt-2 w-full">
                Continuer
              </Button>
            </form>
          </motion.div>
        ) : (
          <motion.form
            key="parcours"
            onSubmit={handleSubmit}
            noValidate
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 30 }}
            transition={{ duration: 0.35, ease: easeOutExpo }}
            className="space-y-5"
          >
            <FormAlert>{formError}</FormAlert>
            <p className="text-sm text-forest-900/65">
              Ces informations permettent d’afficher les cours et les évaluations de ta filière. Ton établissement
              devra ensuite <strong className="font-bold text-forest-900">valider ton inscription</strong> avant que tu
              accèdes à tes classes.
            </p>
            <AcademicFields value={academic} onChange={setAcademic} errors={errors} disabled={submitting} />
            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStep(0)}
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-forest-900/70 transition-colors hover:bg-forest-900/5 hover:text-forest-900"
              >
                <ArrowLeft className="size-4" /> Retour
              </button>
              <Button type="submit" variant="dark" size="lg" loading={submitting}>
                Créer mon compte
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthLayout>
  )
}
