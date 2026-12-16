import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { homePathFor } from '../auth/homePath'
import { useAuth } from '../auth/useAuth'
import { useGoogleSignIn } from '../auth/useGoogleSignIn'
import AuthLayout from '../components/auth/AuthLayout'
import CheckInbox from '../components/auth/CheckInbox'
import GoogleButton from '../components/auth/GoogleButton'
import OrDivider from '../components/auth/OrDivider'
import FormAlert from '../components/forms/FormAlert'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import { isEmail } from '../lib/validation'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const google = useGoogleSignIn()

  const [form, setForm] = useState({ email: location.state?.email ?? '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [unverified, setUnverified] = useState(false)

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    const nextErrors = {}
    if (!isEmail(form.email)) nextErrors.email = 'Saisis une adresse e-mail valide.'
    if (!form.password) nextErrors.password = 'Saisis ton mot de passe.'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    try {
      const { user } = await login(form)
      navigate(location.state?.from ?? homePathFor(user), { replace: true })
    } catch (err) {
      if (err.data?.code === 'email_unverified') return setUnverified(true)
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || google.loading

  if (unverified) {
    return (
      <AuthLayout
        title="Confirme ton adresse."
        subtitle="Ton compte existe, il reste une étape avant de te connecter."
        brandTitle="Plus qu’un clic"
        brandHighlight="et c’est parti."
        footer={
          <button
            type="button"
            onClick={() => setUnverified(false)}
            className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4"
          >
            Retour à la connexion
          </button>
        }
      >
        <CheckInbox email={form.email.trim()} resendPath="/auth/email/resend/">
          Ouvre le message envoyé lors de ton inscription et clique sur le lien de confirmation.
        </CheckInbox>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Content de te revoir."
      subtitle="Connecte-toi pour retrouver tes cours, ton diagnostic et ton planning."
      brandTitle="On reprend"
      brandHighlight="où tu t’étais arrêté."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to="/inscription" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Inscris-toi gratuitement
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {location.state?.notice && (
          <p role="status" className="flex items-center gap-2.5 rounded-lg bg-sage px-3.5 py-2.5 text-[13px] font-medium text-forest-900">
            <CheckCircle2 className="size-4 shrink-0 text-forest-600" /> {location.state.notice}
          </p>
        )}
        <GoogleButton onClick={google.signIn} loading={google.loading} disabled={submitting} />
        <FormAlert>{google.error}</FormAlert>
        <OrDivider />

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <TextField
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            placeholder="prenom.nom@exemple.com"
            value={form.email}
            onChange={update('email')}
            error={errors.email}
            disabled={busy}
          />
          <TextField
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            placeholder="Ton mot de passe"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            disabled={busy}
          />
          <p className="text-right text-sm">
            <Link
              to="/mot-de-passe-oublie"
              state={{ email: form.email }}
              className="font-bold text-forest-900/70 hover:text-forest-900 hover:underline"
            >
              Mot de passe oublié ?
            </Link>
          </p>
          <Button type="submit" variant="dark" size="lg" loading={submitting} disabled={google.loading} className="mt-2 w-full">
            Se connecter
          </Button>
        </form>
        <p className="text-center text-sm text-forest-900/60">
          Vous représentez un établissement ?{' '}
          <Link to="/etablissement/inscription" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Inscrire mon établissement
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
