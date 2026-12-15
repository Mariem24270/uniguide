import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { homePathFor } from '../auth/homePath'
import { useAuth } from '../auth/useAuth'
import { useGoogleSignIn } from '../auth/useGoogleSignIn'
import AuthLayout from '../components/auth/AuthLayout'
import GoogleButton from '../components/auth/GoogleButton'
import OrDivider from '../components/auth/OrDivider'
import FormAlert from '../components/forms/FormAlert'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import { useApi } from '../hooks/useApi'

const benefits = [
  'Publiez vos cours et vos supports PDF',
  'Saisissez les notes, avec un historique complet',
  'Repérez tôt les étudiants en difficulté',
]

/** Activation d'un compte enseignant à partir du lien envoyé par l'établissement. */
export default function AcceptInvitation() {
  const { token } = useParams()
  const { acceptInvitation } = useAuth()
  const navigate = useNavigate()
  const google = useGoogleSignIn()
  const { data: invite, error, loading } = useApi(`/auth/invitations/${encodeURIComponent(token)}/`)

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const next = {}
    if (password.length < 8) next.password = 'Au moins 8 caractères.'
    if (confirm !== password) next.confirm = 'Les deux mots de passe ne correspondent pas.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return
    setSubmitting(true)
    try {
      const { user } = await acceptInvitation(token, { password })
      navigate(homePathFor(user), { replace: true, state: { welcome: 'new' } })
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title={invite ? `Bienvenue, ${invite.first_name}.` : 'Activer votre compte'}
      subtitle={invite ? `${invite.institution} vous invite à rejoindre UniGuide en tant qu’enseignant.` : ''}
      brandTitle="Votre classe,"
      brandHighlight="en un coup d’œil."
      benefits={benefits}
      footer={
        <>
          Déjà activé ?{' '}
          <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            Se connecter
          </Link>
        </>
      }
    >
      {loading ? (
        <LoaderCircle className="mx-auto size-7 animate-spin text-forest-600" />
      ) : error ? (
        <FormAlert>{error.message}</FormAlert>
      ) : invite ? (
        <div className="space-y-6">
          <GoogleButton onClick={google.signIn} loading={google.loading} disabled={submitting} />
          <p className="-mt-3 text-center text-xs text-forest-900/55">
            Utilisez le compte Google de l’adresse {invite.email}.
          </p>
          <FormAlert>{google.error}</FormAlert>
          <OrDivider />
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormAlert>{formError}</FormAlert>
            <TextField label="Adresse e-mail" value={invite.email} readOnly disabled />
            <TextField
              label="Choisissez un mot de passe"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="new-password"
              hint="8 caractères minimum."
            />
            <TextField
              label="Confirmez le mot de passe"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={errors.confirm}
              autoComplete="new-password"
            />
            <Button type="submit" variant="dark" size="lg" loading={submitting} className="w-full">
              Activer mon compte
            </Button>
          </form>
        </div>
      ) : null}
    </AuthLayout>
  )
}
