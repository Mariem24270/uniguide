import { CheckCircle2, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import Button from '../../components/app/AppButton'
import { Card, CardTitle } from '../../components/app/ui'
import FormAlert from '../../components/forms/FormAlert'
import TextField from '../../components/forms/TextField'

const EMPTY = { current: '', password: '', confirm: '' }

/** Changer (ou créer) son mot de passe. Les sessions ouvertes ailleurs sont fermées par le serveur. */
export default function PasswordCard() {
  const { user, changePassword } = useAuth()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [status, setStatus] = useState('idle') // idle | saving | saved

  const field = (name) => ({
    type: 'password',
    value: form[name],
    error: errors[name],
    required: true,
    onChange: (e) => {
      setForm((f) => ({ ...f, [name]: e.target.value }))
      setStatus('idle')
    },
  })

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (user.has_password && !form.current) next.current = 'Indique le mot de passe actuel.'
    if (form.password.length < 8) next.password = 'Au moins 8 caractères.'
    if (form.confirm !== form.password) next.confirm = 'Les deux mots de passe sont différents.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return

    setStatus('saving')
    try {
      await changePassword({ current: form.current, password: form.password })
      setForm(EMPTY)
      setStatus('saved')
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
      setStatus('idle')
    }
  }

  return (
    <Card>
      <CardTitle icon={KeyRound}>{user.has_password ? 'Changer le mot de passe' : 'Créer un mot de passe'}</CardTitle>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormAlert>{formError}</FormAlert>
        <input type="email" value={user.email} readOnly hidden autoComplete="username" />
        <div className="grid gap-4 sm:grid-cols-2">
          {user.has_password && (
            <TextField
              className="sm:col-span-2"
              label="Mot de passe actuel"
              autoComplete="current-password"
              {...field('current')}
            />
          )}
          <TextField label="Nouveau mot de passe" autoComplete="new-password" {...field('password')} />
          <TextField label="Confirmer" autoComplete="new-password" {...field('confirm')} />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="dark" loading={status === 'saving'}>
            Enregistrer
          </Button>
          {status === 'saved' ? (
            <p role="status" className="inline-flex items-center gap-2 text-sm font-bold text-forest-600">
              <CheckCircle2 className="size-4" /> Mot de passe enregistré
            </p>
          ) : (
            <p className="text-[12.5px] text-subtle">Les autres appareils connectés seront déconnectés.</p>
          )}
        </div>
      </form>
    </Card>
  )
}
