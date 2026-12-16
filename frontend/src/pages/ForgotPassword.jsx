import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import AuthLayout from '../components/auth/AuthLayout'
import CheckInbox from '../components/auth/CheckInbox'
import FormAlert from '../components/forms/FormAlert'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import { apiFetch } from '../lib/api'
import { isEmail } from '../lib/validation'

/** Mot de passe oublié : demande d'un lien par e-mail. */
export default function ForgotPassword() {
  const [email, setEmail] = useState(useLocation().state?.email ?? '')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent

  const submit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!isEmail(email)) return setError('Saisis une adresse e-mail valide.')
    setError('')
    setStatus('sending')
    try {
      await apiFetch('/auth/password/forgot/', { method: 'POST', body: { email: email.trim() }, auth: false })
      setStatus('sent')
    } catch (err) {
      setFormError(err.message)
      setStatus('idle')
    }
  }

  return (
    <AuthLayout
      title={status === 'sent' ? 'Regarde ta boîte mail.' : 'Mot de passe oublié ?'}
      subtitle={status === 'sent' ? '' : 'Indique ton adresse : nous t’envoyons un lien pour en choisir un nouveau.'}
      brandTitle="Ça arrive"
      brandHighlight="aux meilleurs."
      footer={
        <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
          Retour à la connexion
        </Link>
      }
    >
      {status === 'sent' ? (
        <CheckInbox email={email.trim()} resendPath="/auth/password/forgot/">
          Si un compte existe avec cette adresse, tu vas recevoir un lien valable 1 heure.
        </CheckInbox>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <TextField
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            placeholder="prenom.nom@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
          />
          <Button type="submit" variant="dark" size="lg" loading={status === 'sending'} className="w-full">
            Recevoir le lien
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
