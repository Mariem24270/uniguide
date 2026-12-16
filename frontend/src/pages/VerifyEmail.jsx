import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import AuthLayout from '../components/auth/AuthLayout'
import FormAlert from '../components/forms/FormAlert'
import Button from '../components/ui/Button'
import { apiFetch } from '../lib/api'

/**
 * Confirmation de l'adresse, depuis le lien reçu par e-mail (jeton après le « # »).
 * Un clic est demandé : les antivirus qui ouvrent les liens tout seuls ne confirment rien.
 */
export default function VerifyEmail() {
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const [error, setError] = useState(token ? '' : 'Ce lien est incomplet. Ouvre-le depuis l’e-mail reçu.')
  const [sending, setSending] = useState(false)

  const confirm = async () => {
    setSending(true)
    setError('')
    try {
      const { email } = await apiFetch('/auth/email/verify/', { method: 'POST', body: { token }, auth: false })
      navigate('/connexion', { replace: true, state: { email, notice: 'Adresse confirmée. Tu peux te connecter.' } })
    } catch (err) {
      setError(err.message)
      setSending(false)
    }
  }

  return (
    <AuthLayout
      title="Dernière étape."
      subtitle="Confirme que cette adresse e-mail est bien la tienne pour activer ton compte."
      brandTitle="Plus qu’un clic"
      brandHighlight="et c’est parti."
      footer={
        <>
          Le lien ne marche plus ? Connecte-toi pour en{' '}
          <Link to="/connexion" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            recevoir un autre
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <FormAlert>{error}</FormAlert>
        <Button type="button" onClick={confirm} variant="dark" size="lg" loading={sending} disabled={!token} className="w-full">
          Confirmer mon adresse
        </Button>
      </div>
    </AuthLayout>
  )
}
