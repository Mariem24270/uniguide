import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { homePathFor } from '../auth/homePath'
import { useAuth } from '../auth/useAuth'
import { useGoogleSignIn } from '../auth/useGoogleSignIn'
import AuthLayout from '../components/auth/AuthLayout'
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

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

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
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || google.loading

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
