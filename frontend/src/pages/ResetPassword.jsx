import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import AuthLayout from '../components/auth/AuthLayout'
import FormAlert from '../components/forms/FormAlert'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import { apiFetch } from '../lib/api'

/** Choix du nouveau mot de passe, depuis le lien reçu par e-mail (jeton après le « # »). */
export default function ResetPassword() {
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(token ? '' : 'Ce lien est incomplet. Ouvre-le depuis l’e-mail reçu.')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (password.length < 8) next.password = 'Au moins 8 caractères.'
    if (confirm !== password) next.confirm = 'Les deux mots de passe sont différents.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      const { email } = await apiFetch('/auth/password/reset/', { method: 'POST', body: { token, password }, auth: false })
      navigate('/connexion', { replace: true, state: { email, notice: 'Mot de passe changé. Tu peux te connecter.' } })
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
      setSaving(false)
    }
  }

  return (
    <AuthLayout
      title="Nouveau mot de passe."
      subtitle="Les appareils encore connectés à ton compte seront déconnectés."
      brandTitle="On repart"
      brandHighlight="sur de bonnes bases."
      footer={
        <>
          Le lien a expiré ?{' '}
          <Link to="/mot-de-passe-oublie" className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4">
            En demander un autre
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        <TextField
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          hint="Au moins 8 caractères, pas uniquement des chiffres."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <TextField
          label="Confirme le mot de passe"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <Button type="submit" variant="dark" size="lg" loading={saving} disabled={!token} className="w-full">
          Enregistrer
        </Button>
      </form>
    </AuthLayout>
  )
}
